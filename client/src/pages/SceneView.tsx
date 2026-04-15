/*
 * Home — Main editor page assembling all components
 * Design: Warm Studio — cream/beige viewport, floating panels
 * 
 * Context-sensitive tool generation flow:
 * 1. User says something about cameras → intent is parsed
 * 2. Scene is analysed for signals (open world, follow cam, buildings, etc.)
 * 3. Tool engine selects baseline tools + intent-driven modifications
 * 4. Locked tools are preserved across regenerations
 * 5. Camera Specialist narrates the selection reasoning
 * 6. Ephemeral side chat: Specialist ↔ Tools Builder exchange (dynamic)
 * 7. Tools build one by one with skeleton → reveal animation
 * 8. Different phrases produce different tool sets
 */
import { useState, useCallback, useRef, useEffect } from "react";
import * as THREE from "three";
import ThreeScene from "@/components/ThreeScene";
import type { SceneObjectInfo, Orientation } from "@/components/ThreeScene";
import ChatPanel from "@/components/ChatPanel";
import type { ChatMessage } from "@/components/ChatPanel";
import PropertiesPanel from "@/components/PropertiesPanel";
import CameraToolsPanel from "@/components/CameraToolsPanel";
import MobilePreview from "@/components/MobilePreview";
import AgentChatPane from "@/components/AgentChatPane";
import type { AgentMessage } from "@/components/AgentChatPane";
import TooltipNarrative from "@/components/TooltipNarrative";
import type { TooltipDef } from "@/components/TooltipNarrative";
import {
  corridorScenario,
  openSpaceScenario,
} from "@/lib/scenarios";
import {
  type ToolId,
  type UserIntent,
  analyseScene,
  parseIntent,
  selectTools,
  generateAgentExchange,
  type AgentExchangeStep,
} from "@/lib/toolEngine";

let msgId = 0;
const nextId = () => `msg-${++msgId}`;

let agentMsgId = 0;
const nextAgentId = () => `agent-${++agentMsgId}`;

export default function SceneView() {
  // Core state
  const [focusMode, setFocusMode] = useState(false);
  const [sceneObjects, setSceneObjects] = useState<SceneObjectInfo[]>([]);
  const [selectedObject, setSelectedObject] = useState<string | null>(null);
  const [chatCollapsed, setChatCollapsed] = useState(false);

  // Camera controls
  const [gameCameraDistance, setGameCameraDistance] = useState(8);
  const [gameCameraFov, setGameCameraFov] = useState(60);
  const [curvePoints, setCurvePoints] = useState<
    [number, number, number, number]
  >([0.25, 0.1, 0.25, 1.0]);

  // New camera tool values
  const [damping, setDamping] = useState(0.25);
  const [cameraAngle, setCameraAngle] = useState(50); // degrees, 30=cinematic 70=top-down
  const [lookAhead, setLookAhead] = useState(0);
  const [shakeIntensity, setShakeIntensity] = useState(0);
  const [shakeFrequency, setShakeFrequency] = useState(10);
  const [dofFocusDistance, setDofFocusDistance] = useState(10);
  const [dofAperture, setDofAperture] = useState(0.5);
  const [letterboxMode, setLetterboxMode] = useState("off");
  const [dollySpeed, setDollySpeed] = useState(1);
  const [blendMode, setBlendMode] = useState("lerp");

  // Mobile preview
  const [testMode, setTestMode] = useState(false);
  const [playerMoveInput, setPlayerMoveInput] = useState<{
    dx: number;
    dz: number;
  }>({ dx: 0, dz: 0 });
  const [cameraOrbitAngle, setCameraOrbitAngle] = useState(-0.3);
  const [orientation, setOrientation] = useState<Orientation>("landscape");

  // Procedural tool building — now dynamic
  const [builtTools, setBuiltTools] = useState<Set<ToolId>>(new Set());
  const [isBuilding, setIsBuilding] = useState(false);
  const [agentChatVisible, setAgentChatVisible] = useState(false);
  const [agentMessages, setAgentMessages] = useState<AgentMessage[]>([]);
  const [currentToolOrder, setCurrentToolOrder] = useState<ToolId[]>([]);
  const [lockedTools, setLockedTools] = useState<Set<ToolId>>(new Set());

  // Focus transition animation state
  const [wireframeProgress, setWireframeProgress] = useState(0);
  const [scenarioRevealCount, setScenarioRevealCount] = useState(-1);
  const [patrolEnabled, setPatrolEnabled] = useState(false);

  // Tooltip narrative
  const [activeTooltip, setActiveTooltip] = useState<TooltipDef | null>(null);
  const tooltipQueue = useRef<TooltipDef[]>([]);
  const tooltipTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const TOOLTIP_DEFS: Record<string, TooltipDef> = {
    focusedWorkflows: {
      id: "focusedWorkflows",
      title: "Focused Workflows",
      body: 'Type "I want to iterate the camera" or press the Camera Workflow button to enter a focused workflow state for camera work.',
      anchor: "chat-input",
      side: "right", // right of chat panel — clear of Camera Workflow button above
      duration: 8000,
    },
    specialistAgent: {
      id: "specialistAgent",
      title: "Area Specialised Sub-Agent",
      body: "Each broad area \u2014 cameras, controls, lighting, etc. \u2014 has a dedicated sub-agent with its own specialised skills and knowledge.",
      anchor: "horizon-ai-header",
      side: "right", // right of chat header — into the open 3D scene area
      duration: 7000,
    },
    toolsBuilder: {
      id: "toolsBuilder",
      title: "Editor Tooling Builder",
      body: "A dedicated sub-agent with skills for building bespoke editor tooling on demand, at the request of the Specialist.",
      anchor: "agent-exchange",
      side: "right", // right of exchange pane — doesn't cover chat
      duration: 6000,
    },
    specialistRequests: {
      id: "specialistRequests",
      title: "Specialist Requests Tools",
      body: "The Specialist assesses the game and user intent to decide what workflows are needed, then asks the Tools Builder to create the right tools.",
      anchor: "agent-exchange",
      side: "right", // right of exchange pane
      duration: 6000,
    },
    proceduralTools: {
      id: "proceduralTools",
      title: "Procedurally Generated Tools",
      body: "Tools are being built on-the-fly by the Tools Builder at the Specialist's request \u2014 tailored to this specific game and context.",
      anchor: "camera-tools-panel",
      side: "left", // left of tools panel — into the open centre of the screen
      duration: 8000,
    },
    focusedState: {
      id: "focusedState",
      title: "Why is this good?",
      body: (
        <div style={{ fontFamily: "'DM Sans', sans-serif" }}>
          <p className="mb-2 text-[12px]" style={{ color: "#5C4F3D" }}>
            This concept can improve creator iteration speed and quality on specific areas by:
          </p>
          <ul className="space-y-1.5" style={{ paddingLeft: 0, listStyle: "none" }}>
            {([
              ["Focused editor visuals", "Strips out unnecessary world visuals and editor UI so creators can focus on what matters."],
              ["Area Specialist sub-agents", "Delegating to a sub-agent loaded with area-specific skills enables smarter, higher-quality output while retaining wider game context."],
              ["Area-specific tooling", "The Specialist can analyse user needs and game goals, then surface the precise tools needed to achieve them."],
              ["Procedural, bespoke tools", "Instead of generic tools that try to fit every situation, the Specialist can request a dedicated Tooling sub-agent to build hyper-bespoke tools at runtime."],
            ] as [string, string][]).map(([heading, desc]) => (
              <li key={heading} className="flex gap-2 items-start">
                <span className="mt-0.5 shrink-0" style={{ color: "#5B5FC7", fontSize: 10 }}>&#9679;</span>
                <span className="text-[12px]" style={{ color: "#5C4F3D" }}>
                  <strong style={{ color: "#3D3A5C" }}>{heading}:</strong>{" "}{desc}
                </span>
              </li>
            ))}
          </ul>
        </div>
      ),
      anchor: "horizon-ai-header",
      side: "right",
    },
  };

  const showTooltip = useCallback((def: TooltipDef) => {
    setActiveTooltip(def);
  }, []);

  const dismissTooltip = useCallback(() => {
    setActiveTooltip(null);
  }, []);

  // Test scenarios
  const [activeScenario, setActiveScenario] = useState<string | null>(null);
  const [scriptedPath, setScriptedPath] = useState<
    Array<{ x: number; z: number }> | null
  >(null);
  const scenarioGroupRef = useRef<THREE.Group | null>(null);

  // Chat messages
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: nextId(),
      role: "agent",
      content:
        'Hey! Ready to build something cool. Tell me what you\'re envisioning\u2014or just say "I want to iterate on the camera" and we\'ll go from there.',
    },
  ]);

  const scriptTimeouts = useRef<ReturnType<typeof setTimeout>[]>([]);
  const isScripting = useRef(false);
  const pipCanvasRef = useRef<HTMLCanvasElement>(null);
  const hasEnteredFocusBefore = useRef(false);
  const lastIntent = useRef<UserIntent>("general");

  const handleObjectsReady = useCallback((objects: SceneObjectInfo[]) => {
    setSceneObjects(objects);
  }, []);

  const handleObjectSelect = useCallback((name: string | null) => {
    setSelectedObject(name);
  }, []);

  // Tooltip #1: Show on page load after 1.5s
  // We use a ref so it only fires once even in StrictMode
  const tooltip1Fired = useRef(false);
  const tooltip2Fired = useRef(false);
  useEffect(() => {
    if (tooltip1Fired.current) return;
    tooltip1Fired.current = true;
    const t = setTimeout(() => {
      setActiveTooltip(TOOLTIP_DEFS.focusedWorkflows);
    }, 1500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Clear all running timeouts
  const clearTimeouts = useCallback(() => {
    scriptTimeouts.current.forEach(clearTimeout);
    scriptTimeouts.current = [];
  }, []);

  // Toggle lock on a tool
  const handleToggleLock = useCallback((toolId: ToolId) => {
    setLockedTools((prev) => {
      const next = new Set<ToolId>(prev);
      if (next.has(toolId)) {
        next.delete(toolId);
      } else {
        next.add(toolId);
      }
      return next;
    });
  }, []);

  // Run the agent-to-agent exchange with dynamic steps
  const runAgentExchange = useCallback(
    (exchangeSteps: AgentExchangeStep[], onComplete: () => void) => {
      setAgentMessages([]);
      setIsBuilding(true);
      setBuiltTools(new Set());

      let cumulativeDelay = 0;
      exchangeSteps.forEach((step, index) => {
        cumulativeDelay += step.delay;
        const timeout = setTimeout(() => {
          // Add message
          setAgentMessages((prev) => {
            const filtered = prev.filter((m) => !m.isTyping);
            return [...filtered, { ...step.message, id: nextAgentId() }];
          });

          // Build tool if specified
          if (step.buildTool) {
            const toolId = step.buildTool;
            setBuiltTools((prev) => {
              const next = new Set<ToolId>(prev);
              next.add(toolId);
              return next;
            });
          }

          // Complete
          if (index === exchangeSteps.length - 1) {
            setTimeout(() => {
              setIsBuilding(false);
              onComplete();
            }, 400);
          }
        }, cumulativeDelay);
        scriptTimeouts.current.push(timeout);
      });
    },
    []
  );

  // Staged focus entry animation: wireframe fade → camera helper → corridor stagger → tools → preview
  const runStagedFocusEntry = useCallback(
    (exchangeSteps: AgentExchangeStep[], tooltipDefs: Record<string, TooltipDef>) => {
      const TOTAL_CORRIDOR_MESHES = 14; // walls + ceilings + floors in corridorScenario
      // Extra delay before Agent Exchange opens so tooltip #2 has time to breathe
      // SPECIALIST_PAUSE: time between corridor reveal and Agent Exchange opening.
      // Tooltip #2 fires at 800ms. Corridor reveals in ~1820ms.
      // At 4000ms pause: tooltip #2 shows for ~(1820+4000-800) = ~5020ms ≈ 5s.
      const SPECIALIST_PAUSE = 4000;

      // Step 1: Start wireframe fade (0 → 1 over 600ms)
      setWireframeProgress(0);
      setScenarioRevealCount(-1);
      setFocusMode(true); // triggers Three.js to spawn corridor geometry (hidden initially)

      // Animate wireframe fade over 600ms
      const WF_DURATION = 600;
      const WF_STEPS = 20;
      for (let i = 1; i <= WF_STEPS; i++) {
        const timeout = setTimeout(() => {
          setWireframeProgress(i / WF_STEPS);
        }, (i / WF_STEPS) * WF_DURATION);
        scriptTimeouts.current.push(timeout);
      }

      // Tooltip #2: Area Specialised Sub-Agent — fires after wireframe fade starts (800ms)
      // Dismissed when Agent Exchange opens (event-driven)
      const t2 = setTimeout(() => {
        setActiveTooltip(tooltipDefs.specialistAgent);
      }, 800);
      scriptTimeouts.current.push(t2);

      // Step 2: Stagger corridor meshes in one by one (starts at 700ms)
      for (let i = 0; i <= TOTAL_CORRIDOR_MESHES; i++) {
        const timeout = setTimeout(() => {
          setScenarioRevealCount(i);
        }, 700 + i * 80);
        scriptTimeouts.current.push(timeout);
      }

      // Step 3: Start tool building after corridor is revealed + specialist pause
      // (~700 + 14*80 = 1820ms) + SPECIALIST_PAUSE
      const toolsStartDelay = 700 + TOTAL_CORRIDOR_MESHES * 80 + 200 + SPECIALIST_PAUSE;
      const toolsTimeout = setTimeout(() => {
        // Show tooltip #3 (implicitly dismisses #2 by replacing active tooltip)
        // Dismissed when tooltip #4 fires (event-driven)
        setActiveTooltip(tooltipDefs.toolsBuilder);
        setAgentChatVisible(true);

        // Tooltip #4: Specialist Requests Tools (7s after exchange opens — 6+ seconds for #3)
        // Dismissed when tooltip #5 fires (event-driven)
        const t4 = setTimeout(() => {
          setActiveTooltip(tooltipDefs.specialistRequests);
        }, 7000);
        scriptTimeouts.current.push(t4);

        // Tooltip #5: Procedurally Generated Tools (14s after exchange opens — 7s gap for #4)
        // Dismissed when exchange closes (event-driven)
        const t5 = setTimeout(() => {
          setActiveTooltip(tooltipDefs.proceduralTools);
        }, 14000);
        scriptTimeouts.current.push(t5);

        runAgentExchange(exchangeSteps, () => {
          // After tools built: dismiss tooltip #5, close exchange pane, show specialist message
          setTimeout(() => {
            // Dismiss tooltip #5 (event-driven: tools done)
            setActiveTooltip((prev) => (prev?.id === "proceduralTools" ? null : prev));
            setAgentChatVisible(false);
            // Specialist completion message
            setMessages((prev) => [
              ...prev,
              {
                id: nextId(),
                role: "agent",
                content:
                  "Tools ready! Try the controls on the right. Lock any tool you want to keep, then try a different prompt to get different tools.",
                agentLabel: "Camera Specialist",
              },
            ]);
            // Enable patrol and auto-open device preview 600ms after tools complete
            setTimeout(() => {
              setPatrolEnabled(true);
              setTestMode(true);
              isScripting.current = false;
              // Tooltip #6: Bespoke Focused Workflow (after everything is ready)
              // Stays until user clicks ✕ — no event-driven dismiss
              setTimeout(() => {
                setActiveTooltip(tooltipDefs.focusedState);
              }, 1200);
            }, 600);
          }, 400);
        });
      }, toolsStartDelay);
      scriptTimeouts.current.push(toolsTimeout);
    },
    [runAgentExchange]
  );

  // Staged focus exit animation: reverse everything
  const runStagedFocusExit = useCallback(() => {
    setTestMode(false);
    setAgentChatVisible(false);
    setPatrolEnabled(false);

    // Fade wireframe back out over 500ms
    const WF_DURATION = 500;
    const WF_STEPS = 15;
    for (let i = 1; i <= WF_STEPS; i++) {
      const timeout = setTimeout(() => {
        setWireframeProgress(1 - i / WF_STEPS);
      }, (i / WF_STEPS) * WF_DURATION);
      scriptTimeouts.current.push(timeout);
    }

    // Hide corridor meshes
    const hideTimeout = setTimeout(() => {
      setScenarioRevealCount(-1);
    }, 100);
    scriptTimeouts.current.push(hideTimeout);

    // Exit focus mode after fade completes
    const exitTimeout = setTimeout(() => {
      setFocusMode(false);
      setWireframeProgress(0);
      setBuiltTools(new Set());
      setCurrentToolOrder([]);
      isScripting.current = false;
    }, WF_DURATION + 100);
    scriptTimeouts.current.push(exitTimeout);
  }, []);

  // Run a chat script sequence
  const runChatScript = useCallback(
    (
      script: Array<{
        delay: number;
        message: Omit<ChatMessage, "id">;
        action?: "startFocus" | "openExchange" | "closeExchange";
      }>,
      exchangeSteps?: AgentExchangeStep[],
      onComplete?: () => void
    ) => {
      let cumulativeDelay = 0;
      script.forEach((step, index) => {
        cumulativeDelay += step.delay;
        const timeout = setTimeout(() => {
          setMessages((prev) => {
            const filtered = prev.filter((m) => !m.isTyping);
            return [...filtered, { ...step.message, id: nextId() }];
          });

          // Tooltip #2: Fire when Camera Specialist first appears
          if (
            step.message.agentLabel === "Camera Specialist" &&
            !step.message.isTyping &&
            step.message.content &&
            !tooltip2Fired.current
          ) {
            tooltip2Fired.current = true;
            setActiveTooltip(TOOLTIP_DEFS.specialistAgent);
          }

          // Handle actions
          if (step.action === "startFocus" && exchangeSteps) {
            // Trigger staged entry animation instead of snapping
            runStagedFocusEntry(exchangeSteps, TOOLTIP_DEFS);
            // Skip the openExchange step — it's handled inside runStagedFocusEntry
            return;
          } else if (step.action === "startFocus") {
            setFocusMode(true);
          } else if (step.action === "openExchange" && exchangeSteps) {
            setAgentChatVisible(true);
            // Start the agent exchange
            runAgentExchange(exchangeSteps, () => {
              // After exchange completes, run the outro
              const outroScript = [
                {
                  delay: 800,
                  message: {
                    role: "agent" as const,
                    content: "",
                    isTyping: true,
                    agentLabel: "Camera Specialist",
                  },
                  action: "closeExchange" as const,
                },
                {
                  delay: 1500,
                  message: {
                    role: "agent" as const,
                    content:
                      "Tools ready! Try the sliders and controls on the right. Lock any tool you want to keep, then try a different prompt to see the tools adapt.",
                    agentLabel: "Camera Specialist",
                  },
                },
              ];

              let outroCumDelay = 0;
              outroScript.forEach((outStep, outIdx) => {
                outroCumDelay += outStep.delay;
                const outTimeout = setTimeout(() => {
                  if (outStep.action === "closeExchange") {
                    setAgentChatVisible(false);
                  }
                  setMessages((prev) => {
                    const filtered = prev.filter((m) => !m.isTyping);
                    return [...filtered, { ...outStep.message, id: nextId() }];
                  });
                  if (outIdx === outroScript.length - 1) {
                    isScripting.current = false;
                    onComplete?.();
                  }
                }, outroCumDelay);
                scriptTimeouts.current.push(outTimeout);
              });
            });
          } else if (step.action === "closeExchange") {
            setAgentChatVisible(false);
          }

          // Only mark scripting done if this is the last step AND
          // we didn't trigger a staged entry (which manages its own lifecycle)
          const triggeredStagedEntry = step.action === "startFocus" && !!exchangeSteps;
          if (
            index === script.length - 1 &&
            !script.some((s) => s.action === "openExchange") &&
            !triggeredStagedEntry
          ) {
            isScripting.current = false;
            onComplete?.();
          }
        }, cumulativeDelay);
        scriptTimeouts.current.push(timeout);
      });
    },
    [runAgentExchange, runStagedFocusEntry]
  );

  // ─── Main message handler ───
  const handleSendMessage = useCallback(
    (text: string) => {
      if (isScripting.current) return;

      // Dismiss tooltip #1 (Focused Workflows) when user sends any message
      setActiveTooltip((prev) => (prev?.id === "focusedWorkflows" ? null : prev));

      setMessages((prev) => [
        ...prev,
        { id: nextId(), role: "user", content: text },
      ]);

      const lower = text.toLowerCase();
      const isCameraRequest =
        lower.includes("camera") ||
        lower.includes("cinematic") ||
        lower.includes("stiff") ||
        lower.includes("floaty") ||
        lower.includes("smooth") ||
        lower.includes("feel") ||
        lower.includes("responsive") ||
        lower.includes("dolly") ||
        lower.includes("depth of field") ||
        lower.includes("letterbox");

      if (isCameraRequest && !focusMode) {
        // ─── Enter focus mode with context-sensitive tools ───
        isScripting.current = true;
        clearTimeouts();

        // Parse intent from user text
        const intent = parseIntent(text);
        lastIntent.current = intent;

        // Analyse scene
        const analysis = analyseScene(sceneObjects);

        // Select tools (respecting locks)
        const selection = selectTools(analysis, intent, lockedTools);

        // Set the tool order
        setCurrentToolOrder(selection.tools);

        // Generate dynamic agent exchange
        const exchangeSteps = generateAgentExchange(
          selection.tools,
          selection.shoppingList
        );

        // Mark as entered (for re-entry detection)
        const isFirstEntry = !hasEnteredFocusBefore.current;
        hasEnteredFocusBefore.current = true;

        // Intro script — just chat messages; staged entry handles the actual transition
        const entryScript = [
          {
            delay: 600,
            message: { role: "agent" as const, content: "", isTyping: true },
          },
          {
            delay: 1800,
            message: {
              role: "agent" as const,
              content: isFirstEntry
                ? "Switching to camera focus mode. Bringing in the Camera Specialist..."
                : "Switching to camera focus mode...",
            },
            action: "startFocus" as const, // triggers runStagedFocusEntry
          },
        ];
        runChatScript(entryScript, exchangeSteps);
      } else if (isCameraRequest && focusMode) {
        // ─── Already in focus mode — regenerate tools with new intent ───
        isScripting.current = true;
        clearTimeouts();

        const intent = parseIntent(text);
        lastIntent.current = intent;
        const analysis = analyseScene(sceneObjects);
        const selection = selectTools(analysis, intent, lockedTools);

        setCurrentToolOrder(selection.tools);

        const exchangeSteps = generateAgentExchange(
          selection.tools,
          selection.shoppingList
        );

        const regenScript = [
          {
            delay: 600,
            message: {
              role: "agent" as const,
              content: "",
              isTyping: true,
              agentLabel: "Camera Specialist",
            },
          },
          {
            delay: 1500,
            message: {
              role: "agent" as const,
              content:
                selection.specialistNarration + " Updating your tools...",
              agentLabel: "Camera Specialist",
            },
            action: "openExchange" as const,
          },
        ];
        runChatScript(regenScript, exchangeSteps);
      } else if (
        (
          lower.includes("exit") ||
          lower.includes("back") ||
          lower.includes("restore") ||
          lower.includes("i'm finished") ||
          lower.includes("im finished") ||
          lower.includes("i'm done") ||
          lower.includes("im done") ||
          lower.includes("done") ||
          lower.includes("finished") ||
          lower.includes("close camera") ||
          lower.includes("leave camera")
        ) &&
        focusMode
      ) {
        // ─── Exit focus mode — staged reverse animation ───
        isScripting.current = true;
        clearTimeouts();
        setActiveScenario(null);
        setScriptedPath(null);

        // Show a brief farewell message first
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            role: "agent",
            content: "Exiting camera focus mode. Restoring your full scene...",
          },
        ]);

        // Run the staged exit after a short delay
        const exitDelay = setTimeout(() => {
          runStagedFocusExit();
          // Final message after exit completes
          setTimeout(() => {
            setMessages((prev) => [
              ...prev,
              {
                id: nextId(),
                role: "agent",
                content:
                  'All objects restored. Your camera tools are saved — re-enter anytime with a different prompt to get different tools. Try "the camera feels stiff" or "I want a cinematic camera".',
              },
            ]);
          }, 800);
        }, 600);
        scriptTimeouts.current.push(exitDelay);
      } else {
        // ─── Default response ───
        setTimeout(() => {
          setMessages((prev) => [
            ...prev,
            {
              id: nextId(),
              role: "agent",
              content: focusMode
                ? 'I\'m in camera focus mode. Try the tools on the right, or type something like "the camera feels stiff" or "I want a cinematic camera" to get different tools! Lock tools you want to keep. Type "exit" to return.'
                : 'Try typing "I want to iterate on the camera" to see the adaptive UI. Or try "the camera feels stiff" or "I want a cinematic camera" for different tool sets!',
              ...(focusMode ? { agentLabel: "Camera Specialist" } : {}),
            },
          ]);
        }, 800);
      }
    },
    [focusMode, sceneObjects, lockedTools, clearTimeouts, runChatScript, runStagedFocusExit]
  );

  // Debug toggle — triggers the full scripted flow (same as typing in chat)
  const handleToggleFocus = useCallback(() => {
    if (isScripting.current) return;
    if (!focusMode) {
      // Trigger the full flow by simulating a chat message
      handleSendMessage("I want to iterate on the camera");
    } else {
      // Exit via the full flow
      handleSendMessage("exit focus");
    }
  }, [focusMode, handleSendMessage]);

  const handleUseCurrentView = useCallback(() => {
    setMessages((prev) => [
      ...prev,
      {
        id: nextId(),
        role: "agent",
        content:
          "Editor viewport captured as game camera position. The PiP preview now matches your current view.",
        agentLabel: "Camera Specialist",
      },
    ]);
  }, []);

  const handleToggleTestMode = useCallback(() => {
    setTestMode((prev) => !prev);
  }, []);

  const handlePlayerMove = useCallback((dx: number, dz: number) => {
    setPlayerMoveInput({ dx, dz });
  }, []);

  const handleCameraOrbit = useCallback((deltaAngle: number) => {
    setCameraOrbitAngle((prev) => prev + deltaAngle);
  }, []);

  // Scenario management
  const clearScenarioGeometry = useCallback(() => {
    const group = scenarioGroupRef.current;
    if (group) {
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
    }
  }, []);

  const handleRunScenario = useCallback(
    (scenario: "corridor" | "openSpace") => {
      // Toggle off if same scenario
      if (activeScenario === scenario) {
        setActiveScenario(null);
        setScriptedPath(null);
        clearScenarioGeometry();
        return;
      }

      // Clear previous
      clearScenarioGeometry();

      const scenarioData =
        scenario === "corridor" ? corridorScenario : openSpaceScenario;

      // Build geometry
      const group = scenarioGroupRef.current;
      if (group) {
        scenarioData.build(group);
      }

      setActiveScenario(scenario);
      setScriptedPath(scenarioData.path);

      // Add chat message
      setMessages((prev) => [
        ...prev,
        {
          id: nextId(),
          role: "agent",
          content:
            scenario === "corridor"
              ? "Tight corridor scenario loaded. Watch how the camera handles narrow spaces as the player walks through."
              : "Open space scenario loaded. The player will weave between trees — watch the camera follow behaviour.",
          agentLabel: "Camera Specialist",
        },
      ]);
    },
    [activeScenario, clearScenarioGeometry]
  );

  const handleScriptedPathComplete = useCallback(() => {
    setScriptedPath(null);
    setMessages((prev) => [
      ...prev,
      {
        id: nextId(),
        role: "agent",
        content:
          "Scripted path complete. You can run it again, try the other scenario, or use the device preview to test manually.",
        agentLabel: "Camera Specialist",
      },
    ]);
  }, []);

  const selectedObjectInfo =
    sceneObjects.find((o) => o.name === selectedObject) ?? null;

  return (
    <div
      className="absolute inset-0 overflow-hidden"
    >
        {/* Three.js viewport */}
        <ThreeScene
          onObjectsReady={handleObjectsReady}
          onObjectSelect={handleObjectSelect}
          focusMode={focusMode}
          selectedObject={selectedObject}
          gameCameraDistance={gameCameraDistance}
          gameCameraFov={gameCameraFov}
          pipCanvasRef={pipCanvasRef}
          playerMoveInput={playerMoveInput}
          cameraOrbitAngle={cameraOrbitAngle}
          orientation={orientation}
          curvePoints={curvePoints}
          scenarioGroupRef={scenarioGroupRef}
          scriptedPath={scriptedPath}
          onScriptedPathComplete={handleScriptedPathComplete}
          damping={damping}
          lookAhead={lookAhead}
          shakeIntensity={shakeIntensity}
          shakeFrequency={shakeFrequency}
          wireframeProgress={wireframeProgress}
          scenarioRevealCount={scenarioRevealCount}
          patrolEnabled={patrolEnabled}
          cameraAngle={cameraAngle}
          disableCameraCollision={true}
        />

        {/* Chat panel (left) */}
        <ChatPanel
          messages={messages}
          onSendMessage={handleSendMessage}
          focusMode={focusMode}
          isCollapsed={chatCollapsed}
          onToggleCollapse={() => setChatCollapsed(!chatCollapsed)}
          onToggleFocus={handleToggleFocus}
        />

        {/* Ephemeral agent-to-agent chat pane */}
        <AgentChatPane
          visible={agentChatVisible}
          messages={agentMessages}
        />

        {/* Properties panel (right, default mode) */}
        <PropertiesPanel
          selectedObject={selectedObjectInfo}
          visible={!focusMode}
        />

        {/* Camera tools panel (right, focus mode) */}
        <CameraToolsPanel
          visible={focusMode}
          distance={gameCameraDistance}
          fov={gameCameraFov}
          onDistanceChange={setGameCameraDistance}
          onFovChange={setGameCameraFov}
          onUseCurrentView={handleUseCurrentView}
          pipCanvasRef={pipCanvasRef}
          onTestMode={handleToggleTestMode}
          isTestMode={testMode}
          orientation={orientation}
          onOrientationChange={setOrientation}
          builtTools={builtTools}
          isBuilding={isBuilding}
          curvePoints={curvePoints}
          onCurveChange={setCurvePoints}
          toolOrder={currentToolOrder}
          lockedTools={lockedTools}
          onToggleLock={handleToggleLock}
          damping={damping}
          onDampingChange={setDamping}
          lookAhead={lookAhead}
          onLookAheadChange={setLookAhead}
          shakeIntensity={shakeIntensity}
          onShakeIntensityChange={setShakeIntensity}
          shakeFrequency={shakeFrequency}
          onShakeFrequencyChange={setShakeFrequency}
          dofFocusDistance={dofFocusDistance}
          onDofFocusDistanceChange={setDofFocusDistance}
          dofAperture={dofAperture}
          onDofApertureChange={setDofAperture}
          letterboxMode={letterboxMode}
          onLetterboxChange={setLetterboxMode}
          dollySpeed={dollySpeed}
          onDollySpeedChange={setDollySpeed}
          blendMode={blendMode}
          onBlendModeChange={setBlendMode}
          cameraAngle={cameraAngle}
          onCameraAngleChange={setCameraAngle}
        />

        {/* Bottom toolbar */}
        {/* Mobile preview (detached phone) */}
        <MobilePreview
          visible={testMode && focusMode}
          onClose={() => setTestMode(false)}
          fov={gameCameraFov}
          distance={gameCameraDistance}
          onPlayerMove={handlePlayerMove}
          onCameraOrbit={handleCameraOrbit}
          pipCanvasRef={pipCanvasRef}
          orientation={orientation}
          onOrientationChange={setOrientation}
        />

        {/* Guided tooltip narrative overlay */}
        <TooltipNarrative
          active={activeTooltip}
          onDismiss={dismissTooltip}
        />
    </div>
  );
}
