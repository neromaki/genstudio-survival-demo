/*
 * Tool Engine — Context-sensitive tool selection
 * 
 * Layer 1: Scene Analysis — inspects scene objects to derive world signals
 * Layer 2: Intent Parsing — user phrase modifies/adds tools on top of baseline
 * Layer 3: Lock Respect — locked tools survive regeneration
 */

// ─── Tool Manifest ───

export type ToolId =
  | "preset"
  | "distance"
  | "curve"
  | "fov"
  | "useView"
  | "pip"
  | "damping"
  | "lookAhead"
  | "cameraShake"
  | "dof"
  | "letterbox"
  | "dollySpeed"
  | "blendTransitions"
  | "cameraAngle";

export type ToolCategory = "core" | "feel" | "cinematic" | "debug";

export type SceneSignal =
  | "openWorld"
  | "enclosedSpaces"
  | "followCam"
  | "hasLandmarks"
  | "multipleCharacters"
  | "hasTrees"
  | "hasBuildings";

export type UserIntent = "general" | "feel" | "cinematic" | "debug";

export interface ToolManifest {
  id: ToolId;
  label: string;
  /** Technical description */
  description: string;
  /** Plain-English tooltip for non-technical users */
  tooltip: string;
  category: ToolCategory;
  relevantSignals: SceneSignal[];
  alwaysBaseline?: boolean;
  fixedTool?: boolean;
  buildNarration: string;
  skeletonHeight: number;
}

// ─── Full Tool Registry ───

export const TOOL_REGISTRY: ToolManifest[] = [
  {
    id: "preset",
    label: "Camera Preset",
    description: "Camera behaviour mode selector",
    tooltip: "Choose how the camera follows the player — like choosing between a handheld camera and a steady tripod.",
    category: "core",
    relevantSignals: [],
    buildNarration: "Preset selector ready — Follow, Orbit, Fixed, and Cinematic modes.",
    skeletonHeight: 72,
  },
  {
    id: "distance",
    label: "Follow Distance",
    description: "Distance from camera to player",
    tooltip: "How far away the camera sits from the player. Closer feels more personal, further gives a wider view of the world.",
    category: "core",
    relevantSignals: ["followCam", "openWorld"],
    buildNarration: "Follow distance slider wired to the game camera. Range 2–20m.",
    skeletonHeight: 80,
  },
  {
    id: "curve",
    label: "Follow Easing",
    description: "Bezier curve editor for camera follow easing",
    tooltip: "Controls the 'feel' of camera movement — whether it starts fast and slows down, or eases in gently. Drag the dots to shape the motion.",
    category: "feel",
    relevantSignals: ["followCam"],
    buildNarration: "Easing curve editor built — draggable bezier control points, outputs cubic-bezier values.",
    skeletonHeight: 100,
  },
  {
    id: "fov",
    label: "Field of View",
    description: "Camera field of view with cone overlay",
    tooltip: "The total area the camera can see. A wide angle shows more of the world but can look stretched. A narrow angle feels zoomed in.",
    category: "core",
    relevantSignals: ["openWorld", "enclosedSpaces"],
    buildNarration: "FOV control done. Range 30°–120° with cone overlay in viewport.",
    skeletonHeight: 80,
  },
  {
    id: "useView",
    label: "Use Current View",
    description: "Snap game camera to editor viewport",
    tooltip: "Sets the game camera to match exactly what you're looking at right now in the editor.",
    category: "core",
    relevantSignals: [],
    fixedTool: true,
    buildNarration: "Viewport capture button ready.",
    skeletonHeight: 64,
  },
  {
    id: "pip",
    label: "Game Camera Preview",
    description: "Live PiP with device preview and orientation toggle",
    tooltip: "A live preview showing what the player will actually see through the game camera on their device.",
    category: "core",
    relevantSignals: [],
    fixedTool: true,
    buildNarration: "Live preview with render target pipeline is up.",
    skeletonHeight: 140,
  },
  // ─── Feel/Polish Tools ───
  {
    id: "damping",
    label: "Camera Damping",
    description: "How quickly the camera catches up to the player",
    tooltip: "How smoothly the camera follows the player. Low damping feels snappy and responsive. High damping feels floaty and cinematic.",
    category: "feel",
    relevantSignals: ["followCam", "openWorld"],
    buildNarration: "Damping control ready. Low values = snappy, high values = smooth and floaty.",
    skeletonHeight: 80,
  },
  {
    id: "lookAhead",
    label: "Look-Ahead",
    description: "How far the camera leads the player's movement direction",
    tooltip: "Makes the camera peek ahead in the direction the player is moving, so you can see what's coming before you get there.",
    category: "feel",
    relevantSignals: ["followCam", "openWorld"],
    buildNarration: "Look-ahead distance slider built. Camera will lead the player's movement direction.",
    skeletonHeight: 80,
  },
  {
    id: "cameraShake",
    label: "Camera Shake",
    description: "Screen shake intensity and frequency",
    tooltip: "Adds a subtle vibration to the camera — like the rumble you feel in an action movie. Great for impacts and explosions.",
    category: "feel",
    relevantSignals: [],
    buildNarration: "Camera shake controls ready — intensity and frequency dials for impact feedback.",
    skeletonHeight: 90,
  },
  // ─── Cinematic Tools ───
  {
    id: "dof",
    label: "Depth of Field",
    description: "Focus distance and blur amount for cinematic depth",
    tooltip: "Blurs objects that are far from the focus point, just like a real camera lens. Makes the scene feel more cinematic and draws attention to what matters.",
    category: "cinematic",
    relevantSignals: ["hasLandmarks", "hasBuildings"],
    buildNarration: "Depth of field controls built — focus distance and aperture blur for cinematic shots.",
    skeletonHeight: 90,
  },
  {
    id: "letterbox",
    label: "Letterbox",
    description: "Cinematic black bars for widescreen framing",
    tooltip: "Adds black bars at the top and bottom of the screen, like a widescreen movie. Instantly makes any scene feel more dramatic.",
    category: "cinematic",
    relevantSignals: [],
    buildNarration: "Letterbox toggle ready — 2.35:1, 1.85:1, or off.",
    skeletonHeight: 64,
  },
  {
    id: "dollySpeed",
    label: "Dolly Speed",
    description: "Camera movement speed along a path",
    tooltip: "How fast the camera glides along a path — like the speed of a camera on a movie dolly track. Slower feels more dramatic.",
    category: "cinematic",
    relevantSignals: ["hasLandmarks"],
    buildNarration: "Dolly speed control wired in. Adjusts how fast the camera moves along cinematic paths.",
    skeletonHeight: 80,
  },
  {
    id: "cameraAngle",
    label: "Camera Angle",
    description: "Vertical pitch angle of the isometric camera",
    tooltip: "How steeply the camera looks down at the scene. A lower angle (30°) feels more cinematic and side-on. A higher angle (70°) feels more top-down and strategic.",
    category: "core",
    relevantSignals: ["followCam", "openWorld"],
    alwaysBaseline: true,
    buildNarration: "Camera angle control built — adjusts isometric pitch from 30° (cinematic) to 70° (top-down).",
    skeletonHeight: 80,
  },
  {
    id: "blendTransitions",
    label: "Blend Transitions",
    description: "How the camera transitions between positions",
    tooltip: "How the camera moves when switching between viewpoints — a sharp cut, a smooth glide, or a gentle ease.",
    category: "cinematic",
    relevantSignals: [],
    buildNarration: "Blend transition selector ready — Cut, Lerp, or Ease for camera switches.",
    skeletonHeight: 64,
  },
];

// ─── Scene Analysis ───

export interface SceneAnalysis {
  signals: Set<SceneSignal>;
  summary: string;
}

export interface SceneObjectInfo {
  name: string;
  type: string;
  color: string;
  visible?: boolean;
}

export function analyseScene(objects: SceneObjectInfo[]): SceneAnalysis {
  const signals = new Set<SceneSignal>();
  const names = objects.map((o) => o.name.toLowerCase());

  if (names.some((n) => n.includes("player") || n.includes("character"))) {
    signals.add("followCam");
  }

  const hasBuildings = names.some(
    (n) =>
      n.includes("tower") ||
      n.includes("warehouse") ||
      n.includes("building") ||
      n.includes("studio") ||
      n.includes("shed")
  );
  const hasTrees = names.some(
    (n) => n.includes("tree") || n.includes("oak") || n.includes("pine")
  );
  const hasLandmarks = names.some(
    (n) => n.includes("landmark") || n.includes("monument") || n.includes("statue")
  );

  if (hasBuildings) signals.add("hasBuildings");
  if (hasTrees) signals.add("hasTrees");
  if (hasLandmarks) signals.add("hasLandmarks");

  const hasEnclosed = names.some(
    (n) =>
      n.includes("corridor") ||
      n.includes("room") ||
      n.includes("tunnel") ||
      n.includes("cave")
  );
  if (hasEnclosed) {
    signals.add("enclosedSpaces");
  } else {
    signals.add("openWorld");
  }

  const characterCount = names.filter(
    (n) => n.includes("player") || n.includes("character") || n.includes("npc")
  ).length;
  if (characterCount > 1) {
    signals.add("multipleCharacters");
  }

  const parts: string[] = [];
  if (signals.has("openWorld")) parts.push("an open-world layout");
  if (signals.has("enclosedSpaces")) parts.push("enclosed spaces");
  if (signals.has("followCam")) parts.push("a player character (follow cam)");
  if (signals.has("hasBuildings")) parts.push("buildings");
  if (signals.has("hasTrees")) parts.push("trees/vegetation");
  if (signals.has("hasLandmarks")) parts.push("landmarks");

  const summary =
    parts.length > 0
      ? `I can see ${parts.join(", ")} in your scene.`
      : "Analysing your scene layout...";

  return { signals, summary };
}

// ─── Intent Parsing ───

export function parseIntent(userText: string): UserIntent {
  const lower = userText.toLowerCase();

  if (
    lower.includes("stiff") ||
    lower.includes("floaty") ||
    lower.includes("smooth") ||
    lower.includes("feel") ||
    lower.includes("responsive") ||
    lower.includes("laggy") ||
    lower.includes("snappy") ||
    lower.includes("polish")
  ) {
    return "feel";
  }

  if (
    lower.includes("cinematic") ||
    lower.includes("film") ||
    lower.includes("movie") ||
    lower.includes("dramatic") ||
    lower.includes("cutscene") ||
    lower.includes("dolly") ||
    lower.includes("depth of field") ||
    lower.includes("letterbox")
  ) {
    return "cinematic";
  }

  if (
    lower.includes("debug") ||
    lower.includes("test") ||
    lower.includes("collision") ||
    lower.includes("frustum") ||
    lower.includes("diagnose")
  ) {
    return "debug";
  }

  return "general";
}

// ─── Tool Selection ───

export interface ToolSelection {
  tools: ToolId[];
  specialistNarration: string;
  shoppingList: string;
}

/** Fixed tools — always shown at the top, never go through build animation */
export const FIXED_TOOLS: ToolId[] = TOOL_REGISTRY
  .filter((t) => t.fixedTool)
  .map((t) => t.id);

export function selectTools(
  analysis: SceneAnalysis,
  intent: UserIntent,
  lockedTools: Set<ToolId>
): ToolSelection {
  const { signals } = analysis;

  // Step 1: Baseline — always-included tools (excluding fixed)
  const selected = new Set<ToolId>();
  for (const tool of TOOL_REGISTRY) {
    if (tool.alwaysBaseline && !tool.fixedTool) {
      selected.add(tool.id);
    }
  }

  // Step 2: Scene-signal-driven tools (excluding fixed)
  for (const tool of TOOL_REGISTRY) {
    if (tool.fixedTool) continue;
    if (tool.relevantSignals.length === 0) continue;
    const matchCount = tool.relevantSignals.filter((s) => signals.has(s)).length;
    if (matchCount > 0) {
      selected.add(tool.id);
    }
  }

  // Step 3: Intent-driven modifications
  switch (intent) {
    case "feel":
      selected.add("damping");
      selected.add("lookAhead");
      selected.add("cameraShake");
      selected.add("curve");
      selected.delete("dof");
      selected.delete("letterbox");
      selected.delete("dollySpeed");
      selected.delete("blendTransitions");
      break;

    case "cinematic":
      selected.add("dof");
      selected.add("letterbox");
      selected.add("dollySpeed");
      selected.add("blendTransitions");
      selected.delete("damping");
      selected.delete("lookAhead");
      selected.delete("cameraShake");
      break;

    case "debug":
      break;

    case "general":
    default:
      if (signals.has("followCam")) {
        selected.add("curve");
        selected.add("damping");
      }
      break;
  }

  // Remove fixed tools from procedural set
  for (const fixedId of FIXED_TOOLS) {
    selected.delete(fixedId);
  }

  // Step 4: Preserve locked tools
  Array.from(lockedTools).forEach((lockedId) => {
    if (!FIXED_TOOLS.includes(lockedId)) {
      selected.add(lockedId);
    }
  });

  // Convert to ordered array
  const orderedTools = TOOL_REGISTRY
    .filter((t) => selected.has(t.id))
    .map((t) => t.id);

  const intentDescriptions: Record<UserIntent, string> = {
    general: "I'll set up a balanced toolkit for general camera iteration.",
    feel: "You want to refine the camera feel — I'll focus on damping, responsiveness, and motion curves.",
    cinematic: "Going cinematic! I'll bring in depth of field, letterboxing, and smooth transitions.",
    debug: "Let's debug the camera. I'll set up diagnostic tools.",
  };

  const specialistNarration = `${analysis.summary} ${intentDescriptions[intent]}`;

  const toolLabels = orderedTools
    .map((id) => TOOL_REGISTRY.find((t) => t.id === id)?.label)
    .filter(Boolean);
  const shoppingList = `I need you to build me: ${toolLabels.join(", ")}. ${
    intent === "feel"
      ? "Focus on responsiveness and motion quality controls."
      : intent === "cinematic"
      ? "Prioritise visual presentation and transition controls."
      : intent === "debug"
      ? "Include diagnostic and testing tools."
      : "A balanced set for general iteration."
  }`;

  return { tools: orderedTools, specialistNarration, shoppingList };
}

// ─── Dynamic Agent Exchange Script Generation ───

export interface AgentExchangeStep {
  delay: number;
  message: {
    sender: "specialist" | "builder";
    content: string;
    isTyping?: boolean;
  };
  buildTool?: ToolId;
}

export function generateAgentExchange(
  tools: ToolId[],
  shoppingList: string
): AgentExchangeStep[] {
  const steps: AgentExchangeStep[] = [];

  // Specialist sends shopping list
  steps.push({
    delay: 600,
    message: { sender: "specialist", content: "", isTyping: true },
  });
  steps.push({
    delay: 1800,
    message: { sender: "specialist", content: shoppingList },
  });

  // Builder acknowledges
  steps.push({
    delay: 800,
    message: { sender: "builder", content: "", isTyping: true },
  });
  steps.push({
    delay: 1600,
    message: {
      sender: "builder",
      content: `On it! ${tools.length} tools to build. Starting now...`,
    },
    buildTool: tools[0],
  });

  // Builder builds each remaining tool — each takes ~2.5s (800ms typing + 1700ms reveal)
  for (let i = 1; i < tools.length; i++) {
    const tool = TOOL_REGISTRY.find((t) => t.id === tools[i]);
    if (!tool) continue;

    steps.push({
      delay: 800,
      message: { sender: "builder", content: "", isTyping: true },
    });
    steps.push({
      delay: 1700 + Math.random() * 400,
      message: { sender: "builder", content: tool.buildNarration },
      buildTool: tools[i],
    });
  }

  // Specialist confirms
  steps.push({
    delay: 1000,
    message: {
      sender: "specialist",
      content: "Perfect, all tools received and validated. Surfacing them now.",
    },
  });

  return steps;
}
