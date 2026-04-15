/*
  GenStudio — Game Recipe Builder
  Data types and mock data for the node-based canvas.
  Extended property model with smart controls, AI reasoning, ripple effects, and warnings.
*/

export type NodeCategory =
  | "character"
  | "mechanic"
  | "environment"
  | "economy"
  | "narrative"
  | "audio"
  | "social"
  | "meta";

export type EmotionType =
  | "curiosity"
  | "greed"
  | "fear"
  | "pride"
  | "wonder"
  | "tension"
  | "power"
  | "belonging";

/* ─── Smart Property Types ─── */

export type PropertyControlType = "slider" | "stepper" | "dropdown" | "toggle" | "text";

export interface PropertyRipple {
  targetNodeId: string;
  targetPropertyKey: string;
  /** Function expressed as a string for display; actual logic is canned */
  relationship: string;
}

export interface PropertyWarningRule {
  /** Condition description for display */
  condition: string;
  /** The warning message */
  message: string;
  /** Threshold values for simple numeric checks */
  when: "high" | "low" | "mismatch";
  threshold?: number;
  /** Reference another property for mismatch checks */
  refPropertyKey?: string;
  refNodeId?: string;
}

export interface NodeProperty {
  key: string;
  value: string | number | boolean;
  unit?: string;
  editable?: boolean;
  /** Smart control type — inferred from data if not set */
  controlType?: PropertyControlType;
  /** For sliders/steppers */
  min?: number;
  max?: number;
  step?: number;
  /** For dropdowns */
  options?: string[];
  /** AI explanation for "why this value?" */
  aiReason?: string;
  /** Ripple effects when this property changes */
  ripples?: PropertyRipple[];
  /** Warning rules for conflict detection */
  warnings?: PropertyWarningRule[];
}

export interface GameNode {
  id: string;
  category: NodeCategory;
  title: string;
  description: string;
  imageUrl?: string;
  x: number;
  y: number;
  children: string[];
  parentId?: string;
  emotions: Partial<Record<EmotionType, number>>;
  isExpanded: boolean;
  suggestedChildren?: SuggestedChild[];
  properties?: NodeProperty[];
  /** Selected vibe that shaped this node's personality */
  vibe?: string;
}

/* ─── Vibe Options ─── */
/* Each category has 3-4 vibe choices that shape the node's personality, properties, and AI reasoning */

export interface VibeOption {
  id: string;
  label: string;
  emoji: string;
  description: string;
  /** How this vibe adjusts the default node */
  nodeOverrides: {
    titleSuffix?: string;
    descriptionTemplate: string;
    propertyAdjustments?: Record<string, string | number | boolean>;
  };
}

export const VIBE_OPTIONS: Record<NodeCategory, VibeOption[]> = {
  mechanic: [
    {
      id: "arcade-fun",
      label: "Arcade Fun",
      emoji: "🎮",
      description: "Bouncy, forgiving, easy to pick up. Think Mario Kart.",
      nodeOverrides: {
        descriptionTemplate: "Snappy, responsive {mechanic} designed for instant fun. Low skill floor, high skill ceiling.",
        propertyAdjustments: { "Difficulty": "Easy to learn", "Feel": "Bouncy & forgiving" },
      },
    },
    {
      id: "sim-realism",
      label: "Sim Realism",
      emoji: "🏎️",
      description: "Weighty, precise, rewards mastery. Think Gran Turismo.",
      nodeOverrides: {
        descriptionTemplate: "Physics-grounded {mechanic} with realistic weight and momentum. Rewards practice and precision.",
        propertyAdjustments: { "Difficulty": "Steep learning curve", "Feel": "Weighty & precise" },
      },
    },
    {
      id: "chaotic-mayhem",
      label: "Chaotic Mayhem",
      emoji: "💥",
      description: "Unpredictable, explosive, laugh-out-loud moments.",
      nodeOverrides: {
        descriptionTemplate: "Wild, unpredictable {mechanic} where anything can happen. Designed for hilarious moments and viral clips.",
        propertyAdjustments: { "Difficulty": "Random factor high", "Feel": "Explosive & surprising" },
      },
    },
    {
      id: "strategic-deep",
      label: "Strategic Depth",
      emoji: "🧠",
      description: "Layered systems, meaningful choices, meta-game.",
      nodeOverrides: {
        descriptionTemplate: "Deeply layered {mechanic} with interconnected systems. Every choice matters and creates emergent strategies.",
        propertyAdjustments: { "Difficulty": "Complex but fair", "Feel": "Thoughtful & rewarding" },
      },
    },
  ],
  environment: [
    {
      id: "cozy-whimsical",
      label: "Cozy & Whimsical",
      emoji: "🌸",
      description: "Warm colors, soft edges, inviting spaces. Studio Ghibli vibes.",
      nodeOverrides: {
        descriptionTemplate: "Warm, inviting {environment} with soft lighting and gentle details. Every corner feels like a hug.",
        propertyAdjustments: { "Mood": "Warm & safe", "Palette": "Pastels & earth tones" },
      },
    },
    {
      id: "epic-vast",
      label: "Epic & Vast",
      emoji: "🏔️",
      description: "Breathtaking scale, dramatic vistas, awe-inspiring.",
      nodeOverrides: {
        descriptionTemplate: "Massive, awe-inspiring {environment} with dramatic scale and sweeping vistas. Makes players feel small in the best way.",
        propertyAdjustments: { "Mood": "Awe & wonder", "Palette": "Bold & cinematic" },
      },
    },
    {
      id: "dark-atmospheric",
      label: "Dark & Atmospheric",
      emoji: "🌑",
      description: "Moody, tense, every shadow tells a story.",
      nodeOverrides: {
        descriptionTemplate: "Brooding, atmospheric {environment} where darkness is a design tool. Tension builds through what you can't see.",
        propertyAdjustments: { "Mood": "Tense & mysterious", "Palette": "Dark with accent lighting" },
      },
    },
    {
      id: "vibrant-stylized",
      label: "Vibrant & Stylized",
      emoji: "🎨",
      description: "Bold colors, strong art direction, instantly iconic.",
      nodeOverrides: {
        descriptionTemplate: "Visually striking {environment} with bold colors and strong art direction. Instantly recognizable and screenshot-worthy.",
        propertyAdjustments: { "Mood": "Energetic & bold", "Palette": "Saturated & contrasty" },
      },
    },
  ],
  character: [
    {
      id: "lovable-mascot",
      label: "Lovable Mascots",
      emoji: "🧸",
      description: "Cute, expressive, merchandise-ready. Think Kirby.",
      nodeOverrides: {
        descriptionTemplate: "Adorable, expressive {character} designed to be instantly lovable. Big eyes, simple shapes, maximum personality.",
        propertyAdjustments: { "Style": "Cute & round", "Appeal": "Universal" },
      },
    },
    {
      id: "edgy-cool",
      label: "Edgy & Cool",
      emoji: "😎",
      description: "Stylish, attitude-driven, aspirational. Think Jet Set Radio.",
      nodeOverrides: {
        descriptionTemplate: "Stylish, attitude-packed {character} that oozes cool. Sharp designs, bold silhouettes, unforgettable presence.",
        propertyAdjustments: { "Style": "Sharp & angular", "Appeal": "Teen/young adult" },
      },
    },
    {
      id: "realistic-grounded",
      label: "Realistic & Grounded",
      emoji: "🧑",
      description: "Believable proportions, relatable personalities.",
      nodeOverrides: {
        descriptionTemplate: "Grounded, believable {character} with realistic proportions and relatable motivations. Players see themselves in them.",
        propertyAdjustments: { "Style": "Realistic proportions", "Appeal": "Mature audiences" },
      },
    },
  ],
  economy: [
    {
      id: "generous-rewarding",
      label: "Generous & Rewarding",
      emoji: "🎁",
      description: "Loot piñatas, constant rewards, dopamine machine.",
      nodeOverrides: {
        descriptionTemplate: "Generous {economy} that showers players with rewards. Every session ends with something new.",
        propertyAdjustments: { "Generosity": "Very high", "Monetization": "Cosmetics only" },
      },
    },
    {
      id: "scarce-meaningful",
      label: "Scarce & Meaningful",
      emoji: "💎",
      description: "Every drop matters, hard-earned treasures.",
      nodeOverrides: {
        descriptionTemplate: "Carefully balanced {economy} where every reward feels earned. Scarcity creates value and memorable moments.",
        propertyAdjustments: { "Generosity": "Restrained", "Monetization": "Skill-gated" },
      },
    },
    {
      id: "player-driven",
      label: "Player-Driven",
      emoji: "🤝",
      description: "Trading, crafting, player-set prices. Emergent markets.",
      nodeOverrides: {
        descriptionTemplate: "Player-driven {economy} where the community sets the value. Trading, crafting, and emergent market dynamics.",
        propertyAdjustments: { "Generosity": "Variable", "Monetization": "Player-to-player" },
      },
    },
  ],
  narrative: [
    {
      id: "emergent-sandbox",
      label: "Emergent & Sandbox",
      emoji: "🌊",
      description: "Player-created stories, systems-driven narrative.",
      nodeOverrides: {
        descriptionTemplate: "Emergent {narrative} where stories arise from player choices and system interactions. No two playthroughs are alike.",
        propertyAdjustments: { "Structure": "Open-ended", "Agency": "Maximum" },
      },
    },
    {
      id: "cinematic-authored",
      label: "Cinematic & Authored",
      emoji: "🎬",
      description: "Directed experience, emotional beats, memorable moments.",
      nodeOverrides: {
        descriptionTemplate: "Carefully authored {narrative} with cinematic pacing and emotional beats. Every moment is crafted for maximum impact.",
        propertyAdjustments: { "Structure": "Linear with branches", "Agency": "Guided" },
      },
    },
    {
      id: "minimal-atmospheric",
      label: "Minimal & Atmospheric",
      emoji: "🌫️",
      description: "Show don't tell, environmental storytelling, mystery.",
      nodeOverrides: {
        descriptionTemplate: "Subtle, atmospheric {narrative} told through environment and implication. The story is there for those who look.",
        propertyAdjustments: { "Structure": "Non-linear", "Agency": "Discovery-based" },
      },
    },
  ],
  audio: [
    {
      id: "dynamic-adaptive",
      label: "Dynamic & Adaptive",
      emoji: "🎵",
      description: "Music that reacts to gameplay, seamless transitions.",
      nodeOverrides: {
        descriptionTemplate: "Adaptive {audio} that responds to player actions and game state. Music builds, shifts, and breathes with the experience.",
        propertyAdjustments: { "Reactivity": "High", "Style": "Layered stems" },
      },
    },
    {
      id: "retro-chiptune",
      label: "Retro & Chiptune",
      emoji: "👾",
      description: "8-bit nostalgia, catchy melodies, pixel-perfect sound.",
      nodeOverrides: {
        descriptionTemplate: "Nostalgic {audio} with chiptune melodies and retro sound effects. Catchy, memorable, and instantly evocative.",
        propertyAdjustments: { "Reactivity": "Medium", "Style": "Chiptune" },
      },
    },
    {
      id: "orchestral-cinematic",
      label: "Orchestral & Cinematic",
      emoji: "🎻",
      description: "Full orchestra, sweeping themes, emotional depth.",
      nodeOverrides: {
        descriptionTemplate: "Grand orchestral {audio} with sweeping themes and emotional depth. Every moment has its own musical identity.",
        propertyAdjustments: { "Reactivity": "Scripted", "Style": "Full orchestra" },
      },
    },
  ],
  social: [
    {
      id: "cooperative-friendly",
      label: "Co-op & Friendly",
      emoji: "🤗",
      description: "Play together, help each other, shared victories.",
      nodeOverrides: {
        descriptionTemplate: "Warm, cooperative {social} design that encourages helping and shared achievement. Toxicity-resistant by design.",
        propertyAdjustments: { "Competition": "Low", "Cooperation": "Core" },
      },
    },
    {
      id: "competitive-ranked",
      label: "Competitive & Ranked",
      emoji: "🏆",
      description: "Leaderboards, rankings, prove your skill.",
      nodeOverrides: {
        descriptionTemplate: "Competitive {social} system with rankings, leaderboards, and skill-based matchmaking. For players who want to prove themselves.",
        propertyAdjustments: { "Competition": "Core", "Cooperation": "Optional" },
      },
    },
    {
      id: "creative-sharing",
      label: "Creative & Sharing",
      emoji: "📸",
      description: "User-generated content, sharing, community creation.",
      nodeOverrides: {
        descriptionTemplate: "Creative {social} platform where players build, share, and remix each other's content. The community IS the content.",
        propertyAdjustments: { "Competition": "Indirect", "Cooperation": "Creative" },
      },
    },
  ],
  meta: [
    {
      id: "progression-hooks",
      label: "Progression Hooks",
      emoji: "📈",
      description: "XP bars, unlock trees, daily rewards, season passes.",
      nodeOverrides: {
        descriptionTemplate: "Engaging {meta} progression with clear goals, satisfying unlocks, and always-one-more-game hooks.",
        propertyAdjustments: { "Retention": "Session-based", "Depth": "Layered" },
      },
    },
    {
      id: "minimal-respect",
      label: "Minimal & Respectful",
      emoji: "🕊️",
      description: "No grind, no FOMO, play when you want.",
      nodeOverrides: {
        descriptionTemplate: "Respectful {meta} design that values player time. No artificial gates, no FOMO, no dark patterns.",
        propertyAdjustments: { "Retention": "Quality-driven", "Depth": "Flat" },
      },
    },
    {
      id: "live-service",
      label: "Live Service",
      emoji: "🔄",
      description: "Regular updates, seasonal content, evolving world.",
      nodeOverrides: {
        descriptionTemplate: "Living {meta} system with regular content drops, seasonal events, and an ever-evolving game world.",
        propertyAdjustments: { "Retention": "Event-driven", "Depth": "Expanding" },
      },
    },
  ],
};

export interface SuggestedChild {
  category: NodeCategory;
  title: string;
  description: string;
}

export interface Connection {
  from: string;
  to: string;
  label?: string;
}

// Category colors — medium saturation for light backgrounds
export const CATEGORY_CONFIG: Record<
  NodeCategory,
  { label: string; icon: string; color: string; colorClass: string; bgColor: string }
> = {
  character: {
    label: "Character",
    icon: "🎭",
    color: "#16a34a",
    colorClass: "text-green-600",
    bgColor: "#f0fdf4",
  },
  mechanic: {
    label: "Mechanic",
    icon: "⚙️",
    color: "#2563eb",
    colorClass: "text-blue-600",
    bgColor: "#eff6ff",
  },
  environment: {
    label: "Environment",
    icon: "🌍",
    color: "#0d9488",
    colorClass: "text-teal-600",
    bgColor: "#f0fdfa",
  },
  economy: {
    label: "Economy",
    icon: "💰",
    color: "#d97706",
    colorClass: "text-amber-600",
    bgColor: "#fffbeb",
  },
  narrative: {
    label: "Narrative",
    icon: "📖",
    color: "#9333ea",
    colorClass: "text-purple-600",
    bgColor: "#faf5ff",
  },
  audio: {
    label: "Audio",
    icon: "🔊",
    color: "#ea580c",
    colorClass: "text-orange-600",
    bgColor: "#fff7ed",
  },
  social: {
    label: "Social",
    icon: "👥",
    color: "#0284c7",
    colorClass: "text-sky-600",
    bgColor: "#f0f9ff",
  },
  meta: {
    label: "Meta",
    icon: "🎯",
    color: "#7c3aed",
    colorClass: "text-violet-600",
    bgColor: "#f5f3ff",
  },
};

// Emotion colors — readable on light backgrounds
export const EMOTION_CONFIG: Record<
  EmotionType,
  { label: string; color: string; description: string }
> = {
  curiosity: {
    label: "Curiosity",
    color: "#0284c7",
    description: "What's behind that door?",
  },
  greed: {
    label: "Greed",
    color: "#d97706",
    description: "I want more, I need more",
  },
  fear: {
    label: "Fear",
    color: "#dc2626",
    description: "Something lurks in the dark",
  },
  pride: {
    label: "Pride",
    color: "#7c3aed",
    description: "I earned this, I'm skilled",
  },
  wonder: {
    label: "Wonder",
    color: "#059669",
    description: "This world is beautiful",
  },
  tension: {
    label: "Tension",
    color: "#ea580c",
    description: "One wrong move and...",
  },
  power: {
    label: "Power",
    color: "#db2777",
    description: "I am unstoppable",
  },
  belonging: {
    label: "Belonging",
    color: "#2563eb",
    description: "We're in this together",
  },
};

// Asset URLs
const ASSETS = {
  bearHero:
    "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/bear-hero-3xYoUyMZeeDiRja7WTkx2A.webp",
  ruins:
    "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/ruins-environment-Jq7jScVdeFa9Lb5c56SAp7.webp",
  treasureItems:
    "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/treasure-items-TWDe3BWSQPZMjFwKxoWVCh.webp",
  combat:
    "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/combat-mechanic-VMLNJUbHWLisWEy4HuJmjG.webp",
  manual:
    "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/manual-page-Jjxk7GRFNNnSKtD9SfFTf8.webp",
  canvasBg:
    "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/canvas-bg-8EVhfwmSPCFmDuuyQ9vimQ.webp",
};

export { ASSETS };

// Demo: pre-built "Ursara" game recipe that appears after the spark prompt
export const DEMO_NODES: GameNode[] = [
  {
    id: "spark",
    category: "narrative",
    title: "Ursara: Ruins of the Forgotten",
    description:
      "A small bear cub explores ancient overgrown ruins, uncovering cryptic secrets and battling stone guardians to restore a lost civilization.",
    x: 0,
    y: 0,
    children: ["char-bear", "env-ruins", "mech-combat", "econ-loot"],
    emotions: { curiosity: 0.9, wonder: 0.8, fear: 0.4, greed: 0.5 },
    isExpanded: true,
  },
  {
    id: "char-bear",
    category: "character",
    title: "Ursara the Bear Cub",
    description:
      "A determined young bear wearing a weathered satchel, armed with a wooden shield and a found sword. Small but brave.",
    imageUrl: ASSETS.bearHero,
    x: -200,
    y: -150,
    children: ["char-backstory", "char-abilities"],
    parentId: "spark",
    emotions: { pride: 0.6, wonder: 0.7 },
    isExpanded: false,
    suggestedChildren: [
      {
        category: "narrative",
        title: "Backstory",
        description: "Why is Ursara alone in the ruins?",
      },
      {
        category: "mechanic",
        title: "Abilities",
        description: "Shield bash, roll dodge, bear roar",
      },
      {
        category: "character",
        title: "Visual Design",
        description: "Color palette, proportions, animations",
      },
    ],
  },
  {
    id: "env-ruins",
    category: "environment",
    title: "The Overgrown Ruins",
    description:
      "Ancient stone structures reclaimed by nature. Crumbling pillars with glowing glyphs, sealed doors hiding secrets, moss-covered pathways.",
    imageUrl: ASSETS.ruins,
    x: 200,
    y: -150,
    children: ["env-secrets"],
    parentId: "spark",
    emotions: { curiosity: 0.9, wonder: 0.9, fear: 0.3 },
    isExpanded: false,
    suggestedChildren: [
      {
        category: "environment",
        title: "Hidden Passages",
        description: "Walls that crumble, floors that open",
      },
      {
        category: "narrative",
        title: "Lore Stones",
        description: "Cryptic inscriptions that tell the story",
      },
      {
        category: "audio",
        title: "Ambience",
        description: "Wind, dripping water, distant echoes",
      },
    ],
  },
  {
    id: "mech-combat",
    category: "mechanic",
    title: "Combat & Evasion",
    description:
      "Timing-based combat with dodge rolls, shield parries, and charged attacks. Enemies telegraph moves with glowing rune patterns.",
    imageUrl: ASSETS.combat,
    x: -200,
    y: 150,
    children: [],
    parentId: "spark",
    emotions: { tension: 0.8, pride: 0.7, fear: 0.5 },
    isExpanded: false,
    suggestedChildren: [
      {
        category: "mechanic",
        title: "Dodge Roll",
        description: "I-frames, stamina cost, direction control",
      },
      {
        category: "mechanic",
        title: "Shield Parry",
        description: "Timing window, stagger effect, risk/reward",
      },
      {
        category: "mechanic",
        title: "Difficulty Curve",
        description: "How challenge escalates across zones",
      },
    ],
  },
  {
    id: "econ-loot",
    category: "economy",
    title: "Relics & Treasures",
    description:
      "Collectible crystal shards, ancient keys, and manual pages. Each relic unlocks new areas or reveals hidden lore.",
    imageUrl: ASSETS.treasureItems,
    x: 200,
    y: 150,
    children: [],
    parentId: "spark",
    emotions: { greed: 0.8, curiosity: 0.6, pride: 0.4 },
    isExpanded: false,
    suggestedChildren: [
      {
        category: "economy",
        title: "Crystal Shards",
        description: "Currency for upgrades and unlocks",
      },
      {
        category: "economy",
        title: "Manual Pages",
        description: "Collectible lore that reveals game secrets",
      },
      {
        category: "mechanic",
        title: "Upgrade System",
        description: "Spend shards to improve abilities",
      },
    ],
  },
  // Second-level nodes (hidden until parent expanded)
  {
    id: "char-backstory",
    category: "narrative",
    title: "The Lost Colony",
    description:
      "Ursara's village vanished overnight. Only the ruins remain, and a faint melody that Ursara remembers from cubhood.",
    x: -350,
    y: -260,
    children: [],
    parentId: "char-bear",
    emotions: { wonder: 0.7, fear: 0.4, curiosity: 0.8 },
    isExpanded: false,
  },
  {
    id: "char-abilities",
    category: "mechanic",
    title: "Bear Abilities",
    description:
      "Shield Bash (stun), Roll Dodge (i-frames), Bear Roar (AoE stagger), Honey Heal (slow regen).",
    x: -350,
    y: -80,
    children: [],
    parentId: "char-bear",
    emotions: { power: 0.7, pride: 0.6 },
    isExpanded: false,
  },
  {
    id: "env-secrets",
    category: "environment",
    title: "The Sealed Vault",
    description:
      "A massive door at the heart of the ruins. Requires 5 crystal keys scattered across different zones. What's inside?",
    x: 350,
    y: -260,
    children: [],
    parentId: "env-ruins",
    emotions: { curiosity: 1.0, greed: 0.6, wonder: 0.8 },
    isExpanded: false,
  },
];

export const DEMO_CONNECTIONS: Connection[] = [
  { from: "spark", to: "char-bear", label: "protagonist" },
  { from: "spark", to: "env-ruins", label: "world" },
  { from: "spark", to: "mech-combat", label: "core loop" },
  { from: "spark", to: "econ-loot", label: "rewards" },
  { from: "char-bear", to: "char-backstory", label: "origin" },
  { from: "char-bear", to: "char-abilities", label: "skills" },
  { from: "env-ruins", to: "env-secrets", label: "goal" },
  // Cross-connections
  { from: "econ-loot", to: "env-secrets", label: "unlocks" },
  { from: "mech-combat", to: "char-abilities" },
];

export function computeEmotionalDNA(
  nodes: GameNode[]
): Record<EmotionType, number> {
  const totals: Record<EmotionType, number> = {
    curiosity: 0,
    greed: 0,
    fear: 0,
    pride: 0,
    wonder: 0,
    tension: 0,
    power: 0,
    belonging: 0,
  };
  let count = 0;
  for (const node of nodes) {
    for (const [emotion, value] of Object.entries(node.emotions)) {
      totals[emotion as EmotionType] += value as number;
    }
    count++;
  }
  if (count > 0) {
    for (const key of Object.keys(totals) as EmotionType[]) {
      totals[key] = Math.min(1, totals[key] / count);
    }
  }
  return totals;
}

export function compileToPrompt(nodes: GameNode[]): string {
  const spark = nodes.find((n) => n.id === "spark");
  const characters = nodes.filter((n) => n.category === "character");
  const mechanics = nodes.filter((n) => n.category === "mechanic");
  const environments = nodes.filter((n) => n.category === "environment");
  const economy = nodes.filter((n) => n.category === "economy");
  const narratives = nodes.filter(
    (n) => n.category === "narrative" && n.id !== "spark"
  );
  const dna = computeEmotionalDNA(nodes);
  const topEmotions = (Object.entries(dna) as [EmotionType, number][])
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);

  let prompt = `GAME CONCEPT: ${spark?.title || "Untitled"}\n`;
  prompt += `${spark?.description || ""}\n\n`;
  prompt += `EMOTIONAL DNA: ${topEmotions.map(([e, v]) => `${e} (${Math.round(v * 100)}%)`).join(", ")}\n\n`;

  const formatNodeWithProps = (n: GameNode) => {
    let line = `  - ${n.title}: ${n.description}\n`;
    if (n.properties && n.properties.length > 0) {
      n.properties.forEach(p => {
        const val = typeof p.value === "boolean" ? (p.value ? "Yes" : "No") : p.value;
        line += `      ${p.key}: ${val}${p.unit ? ` ${p.unit}` : ""}\n`;
      });
    }
    return line;
  };

  if (characters.length) {
    prompt += `CHARACTERS:\n`;
    characters.forEach((c) => { prompt += formatNodeWithProps(c); });
    prompt += "\n";
  }
  if (environments.length) {
    prompt += `ENVIRONMENTS:\n`;
    environments.forEach((e) => { prompt += formatNodeWithProps(e); });
    prompt += "\n";
  }
  if (mechanics.length) {
    prompt += `MECHANICS:\n`;
    mechanics.forEach((m) => { prompt += formatNodeWithProps(m); });
    prompt += "\n";
  }
  if (economy.length) {
    prompt += `ECONOMY:\n`;
    economy.forEach((e) => { prompt += formatNodeWithProps(e); });
    prompt += "\n";
  }
  if (narratives.length) {
    prompt += `NARRATIVE:\n`;
    narratives.forEach((n) => { prompt += formatNodeWithProps(n); });
    prompt += "\n";
  }

  return prompt;
}

/* ─── Ripple effect canned responses ─── */
/* When a property changes, these define what happens to connected nodes */
export interface RippleResult {
  targetNodeId: string;
  targetPropertyKey: string;
  newValue: string | number | boolean;
  explanation: string;
}

export function computeRippleEffects(
  sourceNodeId: string,
  propertyKey: string,
  newValue: string | number | boolean,
  _nodes: GameNode[]
): RippleResult[] {
  const results: RippleResult[] = [];

  // Canned ripple logic for the Racing template
  if (sourceNodeId === "mech-physics") {
    if (propertyKey === "Top Speed" && typeof newValue === "number") {
      // Higher speed → wider drift angle
      const driftAngle = Math.round(25 + (newValue - 60) * 0.25);
      results.push({
        targetNodeId: "mech-drift",
        targetPropertyKey: "Min Boost",
        newValue: newValue > 150 ? "+20%" : "+15%",
        explanation: `Higher top speed requires stronger minimum boost to feel impactful`,
      });
      results.push({
        targetNodeId: "mech-physics",
        targetPropertyKey: "Drift Angle",
        newValue: Math.min(70, Math.max(20, driftAngle)),
        explanation: `Drift angle auto-adjusted to ${Math.min(70, Math.max(20, driftAngle))}° to maintain control at ${newValue} km/h`,
      });
      if (newValue > 160) {
        results.push({
          targetNodeId: "env-hazards",
          targetPropertyKey: "Damage",
          newValue: "Spin-out (2.0s)",
          explanation: `Increased spin-out duration at higher speeds for balanced risk`,
        });
      }
    }
    if (propertyKey === "Acceleration" && typeof newValue === "number") {
      if (newValue < 0.4) {
        results.push({
          targetNodeId: "mech-boost",
          targetPropertyKey: "Speed Bonus",
          newValue: "+35%",
          explanation: `Boost bonus increased to compensate for low base acceleration`,
        });
      }
    }
  }

  if (sourceNodeId === "char-racers") {
    if (propertyKey === "Roster Size" && typeof newValue === "number") {
      results.push({
        targetNodeId: "char-skins",
        targetPropertyKey: "Skins Per Racer",
        newValue: newValue > 12 ? 3 : 5,
        explanation: `Fewer skins per racer to keep total cosmetic count manageable with ${newValue} racers`,
      });
    }
  }

  if (sourceNodeId === "econ-items") {
    if (propertyKey === "Item Slots" && typeof newValue === "number") {
      if (newValue >= 2) {
        results.push({
          targetNodeId: "econ-rarity",
          targetPropertyKey: "Drop Weights",
          newValue: "50% / 35% / 15%",
          explanation: `More item slots means rarer items can drop more often without being overpowered`,
        });
      }
    }
  }

  return results;
}

/* ─── Warning evaluation ─── */
export interface ActiveWarning {
  nodeId: string;
  propertyKey: string;
  message: string;
}

export function evaluateWarnings(nodes: GameNode[]): ActiveWarning[] {
  const warnings: ActiveWarning[] = [];

  const getNodeProp = (nodeId: string, key: string): string | number | boolean | undefined => {
    const node = nodes.find(n => n.id === nodeId);
    const prop = node?.properties?.find(p => p.key === key);
    return prop?.value;
  };

  // Racing template specific warnings
  const topSpeed = getNodeProp("mech-physics", "Top Speed");
  const acceleration = getNodeProp("mech-physics", "Acceleration");

  if (typeof topSpeed === "number" && typeof acceleration === "number") {
    if (topSpeed > 180 && acceleration < 0.5) {
      warnings.push({
        nodeId: "mech-physics",
        propertyKey: "Acceleration",
        message: "Low acceleration with high top speed may frustrate players — karts will feel sluggish off the line",
      });
    }
    if (topSpeed > 200) {
      warnings.push({
        nodeId: "mech-physics",
        propertyKey: "Top Speed",
        message: "Extreme speed may cause camera/control issues on tight tracks — consider 180 km/h max for casual players",
      });
    }
  }

  const rosterSize = getNodeProp("char-racers", "Roster Size");
  const weightClasses = getNodeProp("char-racers", "Weight Classes");
  if (typeof rosterSize === "number" && typeof weightClasses === "number") {
    if (rosterSize < weightClasses * 2) {
      warnings.push({
        nodeId: "char-racers",
        propertyKey: "Roster Size",
        message: `Only ${rosterSize} racers for ${weightClasses} weight classes — some classes may feel empty`,
      });
    }
  }

  const itemSlots = getNodeProp("econ-items", "Item Slots");
  if (typeof itemSlots === "number" && itemSlots > 2) {
    warnings.push({
      nodeId: "econ-items",
      propertyKey: "Item Slots",
      message: "Multiple item slots add complexity — may overwhelm casual players. Consider keeping it simple.",
    });
  }

  const hazardTypes = getNodeProp("env-hazards", "Hazard Types");
  if (typeof hazardTypes === "number" && hazardTypes > 8) {
    warnings.push({
      nodeId: "env-hazards",
      propertyKey: "Hazard Types",
      message: "Too many hazard types can feel chaotic — players need time to learn each one",
    });
  }

  return warnings;
}
