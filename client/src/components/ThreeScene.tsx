/*
 * ThreeScene — 3D viewport with warm cream/beige aesthetic
 * Design: Warm Studio — perspective diamond grid floor, basic geometric objects,
 * ambient + directional lighting, orbit controls
 * 
 * Game camera system: A second PerspectiveCamera follows the Player Character.
 * Its view is rendered to a WebGLRenderTarget and copied to a PiP canvas each frame.
 * Distance, FOV, damping, look-ahead, shake, and orientation are controlled by props.
 *
 * Focus mode: Non-essential objects render as vague outlines (wireframe + low opacity).
 * Scenario templates (corridor + open space) auto-spawn near the player on focus entry.
 */
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { OrbitControls } from "three/examples/jsm/controls/OrbitControls.js";
import { corridorScenario } from "@/lib/scenarios";

// Scene object metadata for the object list
export interface SceneObjectInfo {
  name: string;
  type: string;
  color: string;
  mesh: THREE.Mesh;
  isEssential?: boolean; // Stays visible in focus mode
  /** Store original material for restoring after outline mode */
  originalMaterial?: THREE.Material;
}

export type Orientation = "portrait" | "landscape";

// Resolution constants for each orientation
function getResolution(orientation: Orientation) {
  if (orientation === "portrait") {
    return { w: 180, h: 400 };
  }
  return { w: 400, h: 180 };
}

interface ThreeSceneProps {
  onObjectsReady?: (objects: SceneObjectInfo[]) => void;
  onObjectSelect?: (name: string | null) => void;
  focusMode?: boolean;
  selectedObject?: string | null;
  gameCameraDistance?: number;
  gameCameraFov?: number;
  pipCanvasRef?: React.RefObject<HTMLCanvasElement | null>;
  /** Normalised player movement input from mobile preview (-1..1) */
  playerMoveInput?: { dx: number; dz: number };
  /** Camera orbit angle offset in radians (accumulated) */
  cameraOrbitAngle?: number;
  /** Camera orientation — portrait (9:20) or landscape (20:9) */
  orientation?: Orientation;
  /** Bezier curve control points for camera follow easing */
  curvePoints?: [number, number, number, number];
  /** Test scenario geometry group ref */
  scenarioGroupRef?: React.MutableRefObject<THREE.Group | null>;
  /** Scripted path waypoints for the player to follow */
  scriptedPath?: Array<{ x: number; z: number }> | null;
  /** Callback when scripted path completes */
  onScriptedPathComplete?: () => void;
  /** Camera damping — 0 (snappy) to 1 (floaty) */
  damping?: number;
  /** Look-ahead distance — how far camera leads player movement */
  lookAhead?: number;
  /** Camera shake intensity — 0 (none) to 1 (heavy) */
  shakeIntensity?: number;
  /** Camera shake frequency — oscillations per second */
  shakeFrequency?: number;
  /** Wireframe transition progress 0→1 (0=solid, 1=wireframe). Drives animated fade. */
  wireframeProgress?: number;
  /** Number of corridor mesh children to reveal (for staggered pop-in). -1 = all hidden, 0+ = reveal that many */
  scenarioRevealCount?: number;
  /** Whether the auto-patrol is allowed to run. Becomes true after tools finish building. */
  patrolEnabled?: boolean;
  /** Camera pitch angle in degrees for isometric mode (30=cinematic, 70=top-down). Default 50. */
  cameraAngle?: number;
  /** Disable camera-wall collision avoidance raycasting. Default false. */
  disableCameraCollision?: boolean;
}

export default function ThreeScene({
  onObjectsReady,
  onObjectSelect,
  focusMode = false,
  selectedObject,
  gameCameraDistance = 5,
  gameCameraFov = 60,
  pipCanvasRef,
  playerMoveInput,
  cameraOrbitAngle = 0,
  orientation = "landscape",
  curvePoints = [0.25, 0.1, 0.25, 1.0],
  scenarioGroupRef,
  scriptedPath = null,
  onScriptedPathComplete,
  damping = 0.5,
  lookAhead = 0,
  shakeIntensity = 0,
  shakeFrequency = 10,
  wireframeProgress = 0,
  scenarioRevealCount = -1,
  patrolEnabled = false,
  cameraAngle = 50,
  disableCameraCollision = false,
}: ThreeSceneProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const sceneRef = useRef<THREE.Scene | null>(null);
  const rendererRef = useRef<THREE.WebGLRenderer | null>(null);
  const cameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const controlsRef = useRef<OrbitControls | null>(null);
  const objectsRef = useRef<SceneObjectInfo[]>([]);
  const animFrameRef = useRef<number>(0);
  const raycasterRef = useRef(new THREE.Raycaster());
  const mouseRef = useRef(new THREE.Vector2());
  const onObjectsReadyRef = useRef(onObjectsReady);
  const onObjectSelectRef = useRef(onObjectSelect);
  const focusModeRef = useRef(focusMode);
  const selectedObjectRef = useRef(selectedObject);
  const initializedRef = useRef(false);

  // Player movement refs
  const playerMoveInputRef = useRef(playerMoveInput);
  const cameraOrbitAngleRef = useRef(cameraOrbitAngle);
  const playerVelocityRef = useRef(new THREE.Vector3());

  // Game camera refs
  const gameCameraRef = useRef<THREE.PerspectiveCamera | null>(null);
  const renderTargetRef = useRef<THREE.WebGLRenderTarget | null>(null);
  const distanceLineRef = useRef<THREE.Line | null>(null);
  const fovConeRef = useRef<THREE.LineSegments | null>(null);
  const gameCameraHelperGroupRef = useRef<THREE.Group | null>(null);
  const gameCameraDistanceRef = useRef(gameCameraDistance);
  const gameCameraFovRef = useRef(gameCameraFov);
  const pipCanvasRefInternal = useRef(pipCanvasRef);
  const orientationRef = useRef(orientation);
  const pixelBufferRef = useRef<Uint8Array | null>(null);

  // Camera variable refs
  const curvePointsRef = useRef(curvePoints);
  const dampingRef = useRef(damping);
  const lookAheadRef = useRef(lookAhead);
  const shakeIntensityRef = useRef(shakeIntensity);
  const shakeFrequencyRef = useRef(shakeFrequency);

  // Scripted path refs
  const scriptedPathRef = useRef(scriptedPath);
  const scriptedPathIndexRef = useRef(0);
  const onScriptedPathCompleteRef = useRef(onScriptedPathComplete);

  // Auto-patrol state (looping path through corridor + forest)
  const autoPatrolIndexRef = useRef(0);
  const autoPatrolCancelledRef = useRef(false);
  const patrolEnabledRef = useRef(patrolEnabled);

  // Outline mode tracking
  const outlineMaterialsRef = useRef<Map<string, THREE.MeshBasicMaterial>>(new Map());
  const wasInFocusModeRef = useRef(false);
  const wireframeProgressRef = useRef(wireframeProgress);
  const scenarioRevealCountRef = useRef(scenarioRevealCount);

  // Auto-spawned scenario groups
  const autoScenarioGroupRef = useRef<THREE.Group | null>(null);

  // Camera collision avoidance
  const collisionRaycasterRef = useRef(new THREE.Raycaster());

  // Keep refs in sync with props
  onObjectsReadyRef.current = onObjectsReady;
  onObjectSelectRef.current = onObjectSelect;
  focusModeRef.current = focusMode;
  selectedObjectRef.current = selectedObject;
  gameCameraDistanceRef.current = gameCameraDistance;
  gameCameraFovRef.current = gameCameraFov;
  pipCanvasRefInternal.current = pipCanvasRef;
  playerMoveInputRef.current = playerMoveInput;
  cameraOrbitAngleRef.current = cameraOrbitAngle;
  orientationRef.current = orientation;
  curvePointsRef.current = curvePoints;
  scriptedPathRef.current = scriptedPath;
  onScriptedPathCompleteRef.current = onScriptedPathComplete;
  dampingRef.current = damping;
  lookAheadRef.current = lookAhead;
  shakeIntensityRef.current = shakeIntensity;
  shakeFrequencyRef.current = shakeFrequency;
  wireframeProgressRef.current = wireframeProgress;
  scenarioRevealCountRef.current = scenarioRevealCount;
  patrolEnabledRef.current = patrolEnabled;

  // Resize render target when orientation changes
  useEffect(() => {
    const rt = renderTargetRef.current;
    const gc = gameCameraRef.current;
    if (!rt || !gc) return;
    const { w, h } = getResolution(orientation);
    rt.setSize(w * 2, h * 2);
    gc.aspect = w / h;
    gc.updateProjectionMatrix();
    pixelBufferRef.current = new Uint8Array(w * 2 * h * 2 * 4);
  }, [orientation]);

  // Initialize scene once
  useEffect(() => {
    if (initializedRef.current || !containerRef.current) return;
    initializedRef.current = true;

    const container = containerRef.current;

    // Scene
    const scene = new THREE.Scene();
    scene.background = new THREE.Color("#0D1A0A"); // Don't Starve dark night sky
    sceneRef.current = scene;

    // Editor Camera
    const camera = new THREE.PerspectiveCamera(
      50,
      container.clientWidth / container.clientHeight,
      0.1,
      1000
    );
    camera.position.set(12, 10, 16);
    camera.lookAt(0, 0, 0);
    cameraRef.current = camera;

    // Game Camera
    const initRes = getResolution(orientationRef.current);
    const gameCamera = new THREE.PerspectiveCamera(
      gameCameraFovRef.current,
      initRes.w / initRes.h,
      0.1,
      500
    );
    gameCamera.position.set(0, 3, 5);
    gameCamera.lookAt(0, 1, 0);
    gameCameraRef.current = gameCamera;

    // Render target for PiP
    const renderTarget = new THREE.WebGLRenderTarget(
      initRes.w * 2,
      initRes.h * 2,
      {
        minFilter: THREE.LinearFilter,
        magFilter: THREE.LinearFilter,
        format: THREE.RGBAFormat,
      }
    );
    renderTargetRef.current = renderTarget;
    pixelBufferRef.current = new Uint8Array(initRes.w * 2 * initRes.h * 2 * 4);

    // Renderer
    const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
    renderer.setSize(container.clientWidth, container.clientHeight);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 2.2; // brighter — affects both main canvas and device preview
    container.appendChild(renderer.domElement);
    rendererRef.current = renderer;

    // Controls
    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.dampingFactor = 0.05;
    controls.maxPolarAngle = Math.PI / 2.1;
    controls.minDistance = 5;
    controls.maxDistance = 40;
    controls.target.set(0, 0, 0);
    controlsRef.current = controls;

    // Lighting
    // Don't Starve moody atmosphere: dim moonlight, dark ambient
    const ambientLight = new THREE.AmbientLight("#4A6A5A", 2.5); // brighter ambient so scene is visible
    scene.add(ambientLight);

    const dirLight = new THREE.DirectionalLight("#D8E8FF", 1.8); // cool moonlight — brighter
    dirLight.position.set(8, 15, 10);
    dirLight.castShadow = true;
    dirLight.shadow.mapSize.width = 2048;
    dirLight.shadow.mapSize.height = 2048;
    dirLight.shadow.camera.near = 0.5;
    dirLight.shadow.camera.far = 50;
    dirLight.shadow.camera.left = -15;
    dirLight.shadow.camera.right = 15;
    dirLight.shadow.camera.top = 15;
    dirLight.shadow.camera.bottom = -15;
    scene.add(dirLight);

    const fillLight = new THREE.DirectionalLight("#6A8A6A", 0.8); // green fill light
    fillLight.position.set(-5, 8, -5);
    scene.add(fillLight);

    // Ground plane with diamond grid
    createGroundGrid(scene);

    // Scene objects
    const objects = createSceneObjects(scene);
    objectsRef.current = objects;

    // Notify parent
    onObjectsReadyRef.current?.(objects);

    // --- Game camera helpers ---
    const helperGroup = new THREE.Group();
    helperGroup.visible = false;
    scene.add(helperGroup);
    gameCameraHelperGroupRef.current = helperGroup;

    // Distance line (dashed)
    const lineGeo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(0, 0, 0),
      new THREE.Vector3(0, 0, 0),
    ]);
    const lineMat = new THREE.LineDashedMaterial({
      color: "#5B5FC7",
      dashSize: 0.3,
      gapSize: 0.15,
      transparent: true,
      opacity: 0.6,
    });
    const distanceLine = new THREE.Line(lineGeo, lineMat);
    distanceLine.computeLineDistances();
    helperGroup.add(distanceLine);
    distanceLineRef.current = distanceLine;

    // FOV cone wireframe
    const coneMat = new THREE.LineBasicMaterial({
      color: "#5B5FC7",
      transparent: true,
      opacity: 0.25,
    });
    const coneGeo = new THREE.BufferGeometry();
    coneGeo.setAttribute(
      "position",
      new THREE.Float32BufferAttribute(new Float32Array(16 * 3), 3)
    );
    const fovCone = new THREE.LineSegments(coneGeo, coneMat);
    helperGroup.add(fovCone);
    fovConeRef.current = fovCone;

    // Small camera icon mesh
    const camIconGeo = new THREE.BoxGeometry(0.3, 0.2, 0.15);
    const camIconMat = new THREE.MeshStandardMaterial({
      color: "#5B5FC7",
      roughness: 0.5,
      metalness: 0.3,
    });
    const camIconMesh = new THREE.Mesh(camIconGeo, camIconMat);
    const lensGeo = new THREE.CylinderGeometry(0.08, 0.1, 0.12, 8);
    const lensMat = new THREE.MeshStandardMaterial({
      color: "#3B3FC7",
      roughness: 0.3,
      metalness: 0.5,
    });
    const lensMesh = new THREE.Mesh(lensGeo, lensMat);
    lensMesh.rotation.x = Math.PI / 2;
    lensMesh.position.z = -0.12;
    camIconMesh.add(lensMesh);
    helperGroup.add(camIconMesh);

    // Auto-scenario group (spawned when entering focus mode)
    const autoGroup = new THREE.Group();
    scene.add(autoGroup);
    autoScenarioGroupRef.current = autoGroup;

    // Scenario group for manual scenarios
    if (scenarioGroupRef) {
      if (!scenarioGroupRef.current) {
        const group = new THREE.Group();
        scene.add(group);
        scenarioGroupRef.current = group;
      }
    }

    // Time tracking for shake
    let clock = 0;

    // Animation loop
    const animate = () => {
      animFrameRef.current = requestAnimationFrame(animate);
      controls.update();
      clock += 1 / 60; // approximate frame time

      const isFocus = focusModeRef.current;
      const dist = gameCameraDistanceRef.current;
      const fovVal = gameCameraFovRef.current;
      const dampVal = dampingRef.current;
      const laVal = lookAheadRef.current;
      const shakeInt = shakeIntensityRef.current;
      const shakeFreq = shakeFrequencyRef.current;

      // Move player character: scripted path > manual input > auto-patrol (focus mode)
      const player = objectsRef.current.find(
        (o) => o.name === "Player Character"
      );
      if (player) {
        const path = scriptedPathRef.current;
        const moveInput = playerMoveInputRef.current;
        const hasManualInput = moveInput &&
          (Math.abs(moveInput.dx) > 0.01 || Math.abs(moveInput.dz) > 0.01);

        if (path && path.length > 0) {
          // Scripted path mode (from scenario buttons)
          const idx = scriptedPathIndexRef.current;
          if (idx < path.length) {
            const target = path[idx];
            const dx = target.x - player.mesh.position.x;
            const dz = target.z - player.mesh.position.z;
            const dist2 = Math.sqrt(dx * dx + dz * dz);
            if (dist2 < 0.15) {
              scriptedPathIndexRef.current = idx + 1;
              if (idx + 1 >= path.length) {
                onScriptedPathCompleteRef.current?.();
              }
            } else {
              const speed = 0.04;
              player.mesh.position.x += (dx / dist2) * speed;
              player.mesh.position.z += (dz / dist2) * speed;
              playerVelocityRef.current.set((dx / dist2) * speed, 0, (dz / dist2) * speed);
            }
          }
          player.mesh.position.y = 0;
        } else if (hasManualInput) {
          // Manual input from device preview — cancel auto-patrol
          autoPatrolCancelledRef.current = true;
          const orbitAngle = cameraOrbitAngleRef.current;
          const moveSpeed = 0.08;
          const sinA = Math.sin(orbitAngle);
          const cosA = Math.cos(orbitAngle);
          // Negate dz: swipe up (negative screen Y) = move away from camera (world forward)
          const joyX = moveInput.dx;
          const joyZ = -moveInput.dz; // invert: up = away from camera
          const worldDx = (joyX * cosA - joyZ * sinA) * moveSpeed;
          const worldDz = (joyX * sinA + joyZ * cosA) * moveSpeed;
          player.mesh.position.x += worldDx;
          player.mesh.position.z += worldDz;
          player.mesh.position.y = 0;
          playerVelocityRef.current.set(worldDx, 0, worldDz);
        } else if (isFocus && !autoPatrolCancelledRef.current && patrolEnabledRef.current) {
          // Auto-patrol: follow corridorScenario.path in a loop at half speed
          const patrolPath = corridorScenario.path;
          if (patrolPath.length > 0) {
            const patrolSpeed = 0.015; // half the previous wander speed
            let idx = autoPatrolIndexRef.current % patrolPath.length;
            const target = patrolPath[idx];
            const dx = target.x - player.mesh.position.x;
            const dz = target.z - player.mesh.position.z;
            const d = Math.sqrt(dx * dx + dz * dz);
            if (d < 0.2) {
              // Advance to next waypoint (loop)
              autoPatrolIndexRef.current = (idx + 1) % patrolPath.length;
            } else {
              player.mesh.position.x += (dx / d) * patrolSpeed;
              player.mesh.position.z += (dz / d) * patrolSpeed;
              playerVelocityRef.current.set((dx / d) * patrolSpeed, 0, (dz / d) * patrolSpeed);
            }
            player.mesh.position.y = 0;
          }
        } else {
          // Decay velocity when no input
          playerVelocityRef.current.multiplyScalar(0.9);
        }
      }
      const playerPos = player
        ? player.mesh.position.clone()
        : new THREE.Vector3(0, 1, 0);

      // Look-ahead: offset target position in the direction of player movement
      // Multiplied by 3x for more dramatic visible effect
      const lookAheadOffset = playerVelocityRef.current
        .clone()
        .normalize()
        .multiplyScalar(laVal * 3.0);
      const lookTarget = playerPos.clone().add(lookAheadOffset);

      // Update game camera position: orbit around player using angle
      // In focus mode: fixed isometric-like pitch (50°), horizontal orbit only.
      // The camera stays at a fixed angle above the player — like Don't Starve.
      const orbitAngle = cameraOrbitAngleRef.current;
      // cameraAngle prop in degrees (30=cinematic, 70=top-down), converted to radians
      const pitchRad = (cameraAngle * Math.PI) / 180;
      const horizontalDist = isFocus ? dist * Math.cos(pitchRad) : dist;
      const verticalDist   = isFocus ? dist * Math.sin(pitchRad) : (dist * 0.5 + 1.5);
      const gameCamTargetPos = new THREE.Vector3(
        lookTarget.x + Math.sin(orbitAngle) * horizontalDist,
        lookTarget.y + verticalDist,
        lookTarget.z + Math.cos(orbitAngle) * horizontalDist
      );

      // Damping: convert 0-1 range to lerp factor
      // 0 = snappy (high lerp ~0.35), 1 = extremely floaty (low lerp ~0.005)
      // Exponential curve for more dramatic feel at high damping values
      const baseLerp = 0.35 * Math.pow(0.014, dampVal); // 0.35 → ~0.005

      // Apply bezier curve easing on top of damping
      const cp = curvePointsRef.current;
      const easeFactor = cubicBezierEase(cp[0], cp[1], cp[2], cp[3], baseLerp);

      gameCamera.position.lerp(gameCamTargetPos, easeFactor);

      // ═══ Camera-wall collision avoidance ═══
      // Raycast from player to camera; if collidable geometry blocks the view,
      // pull the camera in to just before the hit point.
      if (isFocus && !disableCameraCollision) {
        const camPos = gameCamera.position.clone();
        const playerHead = playerPos.clone();
        playerHead.y += 0.8; // ray from player head height
        const toCamera = camPos.clone().sub(playerHead);
        const toCameraDist = toCamera.length();

        if (toCameraDist > 0.1) {
          const dir = toCamera.normalize();
          const collRay = collisionRaycasterRef.current;
          collRay.set(playerHead, dir);
          collRay.far = toCameraDist;
          collRay.near = 0;

          // Collect all collidable meshes from the auto-spawned scenario group
          const collidables: THREE.Mesh[] = [];
          const scenarioGroup = autoScenarioGroupRef.current;
          if (scenarioGroup) {
            scenarioGroup.traverse((child) => {
              if (child instanceof THREE.Mesh && child.userData.collidable) {
                collidables.push(child);
              }
            });
          }

          if (collidables.length > 0) {
            const hits = collRay.intersectObjects(collidables, false);
            if (hits.length > 0) {
              // Pull camera to just before the first hit (0.3m offset to avoid clipping)
              const hitDist = Math.max(0.5, hits[0].distance - 0.3);
              const pulledPos = playerHead.clone().add(dir.multiplyScalar(hitDist));
              // Smoothly lerp to the pulled position (fast, so it doesn't clip)
              gameCamera.position.lerp(pulledPos, 0.3);
            }
          }
        }
      }

      // Look at player (with look-ahead offset)
      // In focus mode (isometric): look at ground level for classic top-down feel.
      const lookAtY = isFocus ? lookTarget.y : lookTarget.y + 0.5;
      gameCamera.lookAt(lookTarget.x, lookAtY, lookTarget.z);
      gameCamera.fov = fovVal;
      gameCamera.updateProjectionMatrix();

      // Camera shake — dramatic enough to be clearly visible
      if (shakeInt > 0 && isFocus) {
        const shakeX = Math.sin(clock * shakeFreq * 6.28) * shakeInt * 0.35;
        const shakeY = Math.cos(clock * shakeFreq * 4.17) * shakeInt * 0.25;
        const shakeZ = Math.sin(clock * shakeFreq * 5.03 + 1.7) * shakeInt * 0.15;
        gameCamera.position.x += shakeX;
        gameCamera.position.y += shakeY;
        gameCamera.position.z += shakeZ;
        // Also add slight rotation shake for more cinematic feel
        gameCamera.rotation.z += Math.sin(clock * shakeFreq * 3.5) * shakeInt * 0.008;
      }

      // Handle outline mode for non-essential objects — animated by wireframeProgress
      const wfProgress = wireframeProgressRef.current; // 0=solid, 1=wireframe

      // Show/hide helpers — fade in with wireframe progress
      helperGroup.visible = isFocus && wfProgress > 0.3;

      if (isFocus) {
        camIconMesh.position.copy(gameCamera.position);
        camIconMesh.lookAt(playerPos);

        const linePositions = distanceLine.geometry.attributes
          .position as THREE.BufferAttribute;
        linePositions.setXYZ(
          0,
          gameCamera.position.x,
          gameCamera.position.y,
          gameCamera.position.z
        );
        linePositions.setXYZ(
          1,
          playerPos.x,
          playerPos.y + 0.5,
          playerPos.z
        );
        linePositions.needsUpdate = true;
        distanceLine.computeLineDistances();

        updateFovCone(fovCone, gameCamera, 3.0);
      }

      // (wfProgress already declared above)
      objectsRef.current.forEach((obj) => {
        if (obj.isEssential) return; // Player + Landmark stay normal

        if (isFocus || wfProgress > 0) {
          // Entering or in focus mode — create outline material if needed
          if (!outlineMaterialsRef.current.has(obj.name)) {
            obj.originalMaterial = obj.mesh.material as THREE.Material;
            const outlineMat = new THREE.MeshBasicMaterial({
              color: obj.color,
              wireframe: true,
              transparent: true,
              opacity: 0.2 * wfProgress,
              depthWrite: false,
            });
            outlineMaterialsRef.current.set(obj.name, outlineMat);
          }
          const outlineMat = outlineMaterialsRef.current.get(obj.name)!;
          outlineMat.opacity = 0.2 * wfProgress;
          if (wfProgress > 0.05) {
            obj.mesh.material = outlineMat;
            obj.mesh.castShadow = false;
          } else if (!isFocus && wfProgress <= 0.05 && obj.originalMaterial) {
            // Restore when fully exited
            obj.mesh.material = obj.originalMaterial;
            (obj.mesh.material as THREE.MeshStandardMaterial).opacity = 1;
            obj.mesh.castShadow = true;
          }
        } else if (!isFocus && wasInFocusModeRef.current) {
          // Exiting focus mode — restore original material
          if (obj.originalMaterial) {
            obj.mesh.material = obj.originalMaterial;
            (obj.mesh.material as THREE.MeshStandardMaterial).opacity = 1;
            obj.mesh.visible = true;
            obj.mesh.castShadow = true;
          }
        }
      });

      // Staggered corridor reveal: show/hide children based on scenarioRevealCount
      const revealCount = scenarioRevealCountRef.current;
      const autoGroup = autoScenarioGroupRef.current;
      if (autoGroup && autoGroup.children.length > 0) {
        const corridorGroup = autoGroup.children[0];
        if (corridorGroup) {
          corridorGroup.children.forEach((child, i) => {
            if (revealCount < 0) {
              child.visible = false;
            } else {
              child.visible = i < revealCount;
            }
          });
        }
      }

      // Track focus mode transitions
      if (isFocus !== wasInFocusModeRef.current) {
        wasInFocusModeRef.current = isFocus;
      }

      // Render main viewport
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);

      // Render PiP (game camera view) to render target
      if (isFocus) {
        const curRes = getResolution(orientationRef.current);
        const rtW = curRes.w * 2;
        const rtH = curRes.h * 2;

        helperGroup.visible = false;
        renderer.setRenderTarget(renderTarget);
        renderer.render(scene, gameCamera);
        renderer.setRenderTarget(null);
        // Restore helper visibility based on wireframe progress
        helperGroup.visible = wfProgress > 0.3;

        // Copy render target to PiP canvas
        const pipCanvas = pipCanvasRefInternal.current?.current;
        const pixelBuffer = pixelBufferRef.current;
        if (pipCanvas && pixelBuffer && pixelBuffer.length >= rtW * rtH * 4) {
          const ctx = pipCanvas.getContext("2d");
          if (ctx) {
            renderer.readRenderTargetPixels(
              renderTarget, 0, 0, rtW, rtH, pixelBuffer
            );
            const imageData = ctx.createImageData(rtW, rtH);
            // Render target pixels are linear (pre-tone-mapping display gamma).
            // Apply gamma correction (^1/2.2) + a brightness lift so the PiP
            // canvas matches the main viewport appearance.
            const gammaLUT = new Uint8Array(256);
            for (let i = 0; i < 256; i++) {
              // gamma 1/2.2 then clamp
              gammaLUT[i] = Math.min(255, Math.round(Math.pow(i / 255, 1 / 2.2) * 255));
            }
            for (let y = 0; y < rtH; y++) {
              const srcRow = (rtH - 1 - y) * rtW * 4;
              const dstRow = y * rtW * 4;
              for (let x = 0; x < rtW; x++) {
                const si = srcRow + x * 4;
                const di = dstRow + x * 4;
                imageData.data[di]     = gammaLUT[pixelBuffer[si]];
                imageData.data[di + 1] = gammaLUT[pixelBuffer[si + 1]];
                imageData.data[di + 2] = gammaLUT[pixelBuffer[si + 2]];
                imageData.data[di + 3] = pixelBuffer[si + 3]; // alpha unchanged
              }
            }
            const offscreen = new OffscreenCanvas(rtW, rtH);
            const offCtx = offscreen.getContext("2d")!;
            offCtx.putImageData(imageData, 0, 0);
            ctx.clearRect(0, 0, pipCanvas.width, pipCanvas.height);
            ctx.drawImage(offscreen, 0, 0, rtW, rtH, 0, 0, pipCanvas.width, pipCanvas.height);
          }
        }
      }
    };
    animate();

    // Click handler for object selection
    const handleClick = (event: MouseEvent) => {
      const rect = container.getBoundingClientRect();
      mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1;
      mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1;
      raycasterRef.current.setFromCamera(mouseRef.current, camera);
      const meshes = objectsRef.current
        .filter((o) => o.mesh.visible)
        .map((o) => o.mesh);
      const intersects = raycasterRef.current.intersectObjects(meshes);
      if (intersects.length > 0) {
        const hit = objectsRef.current.find(
          (o) => o.mesh === intersects[0].object
        );
        onObjectSelectRef.current?.(hit?.name ?? null);
      } else {
        onObjectSelectRef.current?.(null);
      }
    };
    renderer.domElement.addEventListener("click", handleClick);

    // Resize handler
    const handleResize = () => {
      const w = container.clientWidth;
      const h = container.clientHeight;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
      renderer.domElement.removeEventListener("click", handleClick);
      cancelAnimationFrame(animFrameRef.current);
      renderTarget.dispose();
      renderer.dispose();
      if (container && renderer.domElement.parentNode === container) {
        container.removeChild(renderer.domElement);
      }
      initializedRef.current = false;
    };
  }, []);

  // Auto-spawn scenario templates when entering focus mode
  useEffect(() => {
    const group = autoScenarioGroupRef.current;
    if (!group) return;

    if (focusMode) {
      // Clear any existing auto-spawned geometry
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        if (child instanceof THREE.Mesh) {
          child.geometry.dispose();
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
      // Spawn L-shaped corridor at origin (no offset — path coords are world-space)
      // All meshes start hidden; the parent controls reveal via scenarioRevealCount
      const corridorGroup = new THREE.Group();
      corridorScenario.build(corridorGroup);
      corridorGroup.children.forEach((child) => { child.visible = false; });
      group.add(corridorGroup);

      // Reset auto-patrol to start of path; patrol is gated by patrolEnabledRef
      autoPatrolIndexRef.current = 0;
      autoPatrolCancelledRef.current = false;
      patrolEnabledRef.current = false; // will be set true by parent after tools build

      // Move player to patrol start position
      const startPos = corridorScenario.playerStart;
      const player = objectsRef.current.find((o) => o.name === "Player Character");
      if (player && startPos) {
        player.mesh.position.set(startPos.x, 0, startPos.z);
      }
    } else {
      // Clean up auto-spawned geometry
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
      }
    }
  }, [focusMode]);

  // Highlight selected object
  useEffect(() => {
    objectsRef.current.forEach((obj) => {
      const mat = obj.mesh.material;
      if (mat instanceof THREE.MeshStandardMaterial) {
        if (obj.name === selectedObject) {
          mat.emissive = new THREE.Color("#5B5FC7");
          mat.emissiveIntensity = 0.15;
        } else {
          mat.emissive = new THREE.Color("#000000");
          mat.emissiveIntensity = 0;
        }
      }
    });
  }, [selectedObject]);

  // Expose scene ref for scenario geometry management
  useEffect(() => {
    if (scenarioGroupRef && sceneRef.current) {
      if (!scenarioGroupRef.current) {
        const group = new THREE.Group();
        sceneRef.current.add(group);
        scenarioGroupRef.current = group;
      }
    }
  }, [scenarioGroupRef]);

  // Reset scripted path index when path changes
  useEffect(() => {
    scriptedPathIndexRef.current = 0;
  }, [scriptedPath]);

  return (
    <div
      ref={containerRef}
      className="absolute inset-0"
      style={{ cursor: "default" }}
    />
  );
}

// --- Helper functions ---

function cubicBezierEase(
  cp1x: number,
  cp1y: number,
  cp2x: number,
  cp2y: number,
  baseFactor: number
): number {
  const t = baseFactor;
  const t2 = t * t;
  const t3 = t2 * t;
  const mt = 1 - t;
  const mt2 = mt * mt;
  const y = 3 * mt2 * t * cp1y + 3 * mt * t2 * cp2y + t3;
  return Math.max(0.003, Math.min(0.4, y));
}

function createGroundGrid(scene: THREE.Scene) {
  const groundGeo = new THREE.PlaneGeometry(80, 80);
  const groundMat = new THREE.MeshStandardMaterial({
    color: "#1A2A10", // dark forest floor
    roughness: 1.0,
    metalness: 0,
  });
  const ground = new THREE.Mesh(groundGeo, groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = -0.01;
  ground.receiveShadow = true;
  scene.add(ground);

  const gridMaterial = new THREE.LineBasicMaterial({
    color: "#2A4020", // subtle dark green grid
    transparent: true,
    opacity: 0.3,
  });

  const gridSize = 40;
  const gridStep = 2;
  const points: THREE.Vector3[] = [];

  for (let i = -gridSize; i <= gridSize; i += gridStep) {
    points.push(new THREE.Vector3(i - gridSize, 0, -gridSize));
    points.push(new THREE.Vector3(i + gridSize, 0, gridSize));
  }
  for (let i = -gridSize; i <= gridSize; i += gridStep) {
    points.push(new THREE.Vector3(-gridSize, 0, i - gridSize));
    points.push(new THREE.Vector3(gridSize, 0, i + gridSize));
  }

  const gridGeo = new THREE.BufferGeometry().setFromPoints(points);
  const grid = new THREE.LineSegments(gridGeo, gridMaterial);
  scene.add(grid);
}

function createSceneObjects(scene: THREE.Scene): SceneObjectInfo[] {
  const objects: SceneObjectInfo[] = [];

  const mat = (color: string, roughness = 0.85, metalness = 0.0) =>
    new THREE.MeshStandardMaterial({ color, roughness, metalness, transparent: true, opacity: 1 });

  // ─── Ground ───
  const groundGeo = new THREE.PlaneGeometry(80, 80, 1, 1);
  const ground = new THREE.Mesh(groundGeo, mat("#2D3B1E", 1.0));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  scene.add(ground);

  // ─── Player Character (Wilson-style: dark coat, big head) ───
  const playerGroup = new THREE.Group();
  // Body (dark coat)
  const bodyMesh = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.75, 0.3), mat("#2A2A2A"));
  bodyMesh.position.y = 0.8;
  playerGroup.add(bodyMesh);
  // Head (pale)
  const headMesh = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 0.4), mat("#E8D5B0"));
  headMesh.position.y = 1.45;
  playerGroup.add(headMesh);
  // Hair (black spiky top)
  const hairMesh = new THREE.Mesh(new THREE.ConeGeometry(0.22, 0.35, 5), mat("#111111"));
  hairMesh.position.y = 1.82;
  playerGroup.add(hairMesh);
  // Legs
  const legL = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.2), mat("#1A1A1A"));
  legL.position.set(-0.16, 0.22, 0);
  playerGroup.add(legL);
  const legR = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.45, 0.2), mat("#1A1A1A"));
  legR.position.set(0.16, 0.22, 0);
  playerGroup.add(legR);
  playerGroup.position.set(0, 0, 0);
  playerGroup.castShadow = true;
  scene.add(playerGroup);
  objects.push({
    name: "Player Character",
    type: "Capsule",
    color: "#2A2A2A",
    mesh: playerGroup as unknown as THREE.Mesh,
    isEssential: true,
  });

  // ─── Helper: Don't Starve spooky tree ───
  function addSpookyTree(x: number, z: number, scale = 1.0) {
    // Trunk — dark, slightly tapered
    const trunk = new THREE.Mesh(
      new THREE.CylinderGeometry(0.12 * scale, 0.18 * scale, 2.2 * scale, 6),
      mat("#1C1208")
    );
    trunk.position.set(x, 1.1 * scale, z);
    trunk.castShadow = true;
    scene.add(trunk);
    // Canopy — dark angular cone (like DS's spooky trees)
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(0.85 * scale, 1.6 * scale, 7),
      mat("#1A2B0E")
    );
    canopy.position.set(x, 2.9 * scale, z);
    canopy.rotation.y = Math.random() * Math.PI;
    canopy.castShadow = true;
    scene.add(canopy);
    // Second smaller canopy layer
    const canopy2 = new THREE.Mesh(
      new THREE.ConeGeometry(0.55 * scale, 1.0 * scale, 6),
      mat("#243D10")
    );
    canopy2.position.set(x, 3.8 * scale, z);
    canopy2.rotation.y = Math.random() * Math.PI;
    canopy2.castShadow = true;
    scene.add(canopy2);
    objects.push({ name: "Spooky Tree", type: "Tree", color: "#1A2B0E", mesh: canopy });
  }

  // Tree cluster — left side
  addSpookyTree(-7, -3, 1.1);
  addSpookyTree(-9, -1, 0.9);
  addSpookyTree(-8, 2, 1.0);
  addSpookyTree(-6, 5, 1.2);
  addSpookyTree(-10, 5, 0.85);
  // Tree cluster — right side
  addSpookyTree(7, -4, 1.0);
  addSpookyTree(9, -1, 1.1);
  addSpookyTree(8, 3, 0.9);
  addSpookyTree(10, 6, 1.0);
  // Scattered background
  addSpookyTree(-4, -8, 0.95);
  addSpookyTree(3, -9, 1.05);
  addSpookyTree(0, -10, 0.8);
  addSpookyTree(5, 8, 0.9);
  addSpookyTree(-3, 9, 1.0);

  // ─── Boulders / Rocks ───
  function addRock(x: number, z: number, s: number, color = "#4A4040") {
    const rock = new THREE.Mesh(
      new THREE.DodecahedronGeometry(s, 0),
      mat(color, 0.95)
    );
    rock.position.set(x, s * 0.6, z);
    rock.rotation.set(Math.random(), Math.random(), Math.random());
    rock.castShadow = true;
    scene.add(rock);
    objects.push({ name: "Boulder", type: "Box", color, mesh: rock });
  }
  addRock(-4, -5, 0.6);
  addRock(-3, -4.5, 0.4, "#3A3535");
  addRock(5, -3, 0.7);
  addRock(5.5, -2, 0.35, "#5A4A4A");
  addRock(-1, 7, 0.5);
  addRock(2, 7.5, 0.3, "#3A3535");
  addRock(-6, -7, 0.55);

  // ─── Campfire ───
  const campfireGroup = new THREE.Group();
  // Log pile
  const log1 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), mat("#3D2008"));
  log1.rotation.z = Math.PI / 4;
  log1.position.set(0.1, 0.1, 0);
  campfireGroup.add(log1);
  const log2 = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.8, 6), mat("#3D2008"));
  log2.rotation.z = -Math.PI / 4;
  log2.position.set(-0.1, 0.1, 0);
  campfireGroup.add(log2);
  // Ember glow (bright orange sphere)
  const ember = new THREE.Mesh(
    new THREE.SphereGeometry(0.18, 8, 8),
    new THREE.MeshStandardMaterial({ color: "#FF6B1A", emissive: "#FF4400", emissiveIntensity: 2.0, roughness: 0.3 })
  );
  ember.position.y = 0.22;
  campfireGroup.add(ember);
  // Flame tip
  const flame = new THREE.Mesh(
    new THREE.ConeGeometry(0.12, 0.4, 6),
    new THREE.MeshStandardMaterial({ color: "#FFAA00", emissive: "#FF6600", emissiveIntensity: 3.0, roughness: 0.2 })
  );
  flame.position.y = 0.55;
  campfireGroup.add(flame);
  campfireGroup.position.set(2, 0, 2);
  scene.add(campfireGroup);
  objects.push({ name: "Campfire", type: "Box", color: "#FF6B1A", mesh: ember, isEssential: true });

  // Point light for campfire glow
  const fireLight = new THREE.PointLight("#FF8833", 5.0, 14); // wider, brighter campfire glow
  fireLight.position.set(2, 1.2, 2);
  scene.add(fireLight);

  // ─── Wooden Chest ───
  const chestBase = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.45, 0.5), mat("#5C3A1A"));
  chestBase.position.set(-2, 0.22, -2);
  chestBase.castShadow = true;
  scene.add(chestBase);
  const chestLid = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.2, 0.5), mat("#7A4E22"));
  chestLid.position.set(-2, 0.55, -2);
  chestLid.castShadow = true;
  scene.add(chestLid);
  // Metal clasp
  const clasp = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.08, 0.06), mat("#B8A060", 0.4, 0.8));
  clasp.position.set(-2, 0.44, -1.75);
  scene.add(clasp);
  objects.push({ name: "Chest", type: "Box", color: "#5C3A1A", mesh: chestBase });

  // ─── Berry Bush ───
  function addBush(x: number, z: number) {
    const bush = new THREE.Mesh(new THREE.SphereGeometry(0.4, 7, 6), mat("#2D5E1E", 0.9));
    bush.scale.set(1, 0.7, 1);
    bush.position.set(x, 0.28, z);
    bush.castShadow = true;
    scene.add(bush);
    // Berry dots
    for (let i = 0; i < 4; i++) {
      const berry = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 5, 5),
        mat("#CC2222", 0.5)
      );
      const angle = (i / 4) * Math.PI * 2;
      berry.position.set(x + Math.cos(angle) * 0.28, 0.35, z + Math.sin(angle) * 0.28);
      scene.add(berry);
    }
    objects.push({ name: "Berry Bush", type: "Tree", color: "#2D5E1E", mesh: bush });
  }
  addBush(3, -1);
  addBush(-3, 3);
  addBush(0, -5);
  addBush(4, 5);

  // ─── Grass tufts (simple crossed quads) ───
  const grassPositions = [
    [-1, -3], [2, -2], [-4, 1], [1, 4], [-5, -2], [3, 1], [-2, 6], [6, 1], [-1, -6], [4, -6]
  ] as [number, number][];
  grassPositions.forEach(([gx, gz]) => {
    const g = new THREE.Mesh(
      new THREE.PlaneGeometry(0.5, 0.4),
      mat("#3A5C1A", 1.0)
    );
    g.position.set(gx, 0.2, gz);
    g.rotation.y = Math.random() * Math.PI;
    scene.add(g);
    const g2 = g.clone();
    g2.rotation.y = g.rotation.y + Math.PI / 2;
    scene.add(g2);
  });

  // ─── Ambient fog-like ground mist (dark plane slightly above ground) ───
  const mistGeo = new THREE.PlaneGeometry(60, 60);
  const mistMat = new THREE.MeshStandardMaterial({
    color: "#1A2810",
    transparent: true,
    opacity: 0.18,
    roughness: 1.0,
    depthWrite: false,
  });
  const mist = new THREE.Mesh(mistGeo, mistMat);
  mist.rotation.x = -Math.PI / 2;
  mist.position.y = 0.02;
  scene.add(mist);

  return objects;
}

function updateFovCone(
  cone: THREE.LineSegments,
  cam: THREE.PerspectiveCamera,
  length: number
) {
  const fovRad = THREE.MathUtils.degToRad(cam.fov / 2);
  const aspect = cam.aspect;
  const halfH = Math.tan(fovRad) * length;
  const halfW = halfH * aspect;

  const tl = new THREE.Vector3(-halfW, halfH, -length);
  const tr = new THREE.Vector3(halfW, halfH, -length);
  const bl = new THREE.Vector3(-halfW, -halfH, -length);
  const br = new THREE.Vector3(halfW, -halfH, -length);
  const origin = new THREE.Vector3(0, 0, 0);

  const m = cam.matrixWorld;
  tl.applyMatrix4(m);
  tr.applyMatrix4(m);
  bl.applyMatrix4(m);
  br.applyMatrix4(m);
  origin.applyMatrix4(m);

  const pos = cone.geometry.attributes.position as THREE.BufferAttribute;
  let idx = 0;
  const setSegment = (a: THREE.Vector3, b: THREE.Vector3) => {
    pos.setXYZ(idx++, a.x, a.y, a.z);
    pos.setXYZ(idx++, b.x, b.y, b.z);
  };

  setSegment(origin, tl);
  setSegment(origin, tr);
  setSegment(origin, bl);
  setSegment(origin, br);
  setSegment(tl, tr);
  setSegment(tr, br);
  setSegment(br, bl);
  setSegment(bl, tl);

  pos.needsUpdate = true;
  cone.geometry.setDrawRange(0, idx);
}
