# GenStudio UX Mockup - Design Brainstorm

## Context
GenStudio is Meta's AI-native game creation platform for Horizon. It's a web-based tool where anyone can create, remix, and publish 3D games through conversational AI prompts. The UX needs to feel futuristic, creative, and accessible — bridging the gap between powerful game engine capabilities and a simple chat-first interface.

---

<response>
## Idea 1: "Digital Forge" — Industrial Futurism

<text>

**Design Movement**: Neo-Industrial / Digital Brutalism meets Soft Futurism. Think of a high-tech workshop where raw materials (prompts) are forged into polished games. Inspired by SpaceX mission control interfaces crossed with creative tools like Figma.

**Core Principles**:
1. **Exposed Structure** — UI chrome is visible and honest; panels have clear borders and mechanical feel
2. **Warm Machinery** — Dark backgrounds with warm amber/copper accents suggesting a forge at work
3. **Progressive Revelation** — Complex features emerge only when needed, keeping the initial experience clean
4. **Tactile Feedback** — Every interaction feels physical, like operating precision machinery

**Color Philosophy**: Deep charcoal (#1A1A2E) as the workspace, with molten amber (#F59E0B) for active/creation states, cool steel blue (#64748B) for structural elements, and bright white sparks (#FAFAFA) for text. The palette evokes a forge — dark, warm, and purposeful.

**Layout Paradigm**: A "workbench" layout — the main canvas/preview dominates the center (70% width), with a collapsible tool rail on the left (icons only, expanding on hover) and the AI chat panel as a slide-out drawer from the right. The home page uses a full-bleed hero with the prompt interface floating as a "command terminal" in the center.

**Signature Elements**:
1. Glowing edge borders on active panels that pulse subtly during AI generation
2. A "spark" particle effect that triggers when AI completes a generation task
3. Monospaced type mixed with geometric sans for a technical-creative tension

**Interaction Philosophy**: Interactions feel like operating precision tools — clicks have weight, drags have momentum, and completions have satisfying micro-animations. Loading states show a "forging" animation.

**Animation**: Panel transitions use spring physics with slight overshoot. AI generation progress shown as a molten metal fill animation. Hover states reveal tool labels with a slide-up + fade. Page transitions use a horizontal wipe.

**Typography System**: "JetBrains Mono" for code/prompts and system labels; "Space Grotesk" for headings and UI text. The contrast between monospace and geometric creates a technical-creative duality.

</text>
<probability>0.06</probability>
</response>

---

<response>
## Idea 2: "Infinite Canvas" — Spatial Minimalism

<text>

**Design Movement**: Spatial Computing Aesthetic / Calm Technology. Inspired by Apple Vision Pro interfaces and Notion's clean workspace philosophy. The interface feels like floating in a creative void where ideas materialize.

**Core Principles**:
1. **Spatial Depth** — Layers of translucent panels create a sense of z-depth without clutter
2. **Breathing Space** — Generous whitespace and padding; the interface never feels cramped
3. **Contextual Emergence** — UI elements appear and disappear based on context, like a smart assistant
4. **Material Honesty** — Glass-morphism used sparingly and purposefully, not decoratively

**Color Philosophy**: Near-white background (#FAFBFC) with a single accent — electric indigo (#4F46E5) — used sparingly for CTAs and active states. Neutral grays create hierarchy. The palette is deliberately restrained to let the 3D preview content be the visual star.

**Layout Paradigm**: An "infinite canvas" approach — the home page is a single scrollable plane with the prompt bar fixed at the bottom (like a search bar). The editor uses a floating panel architecture where the 3D preview fills the entire viewport, and tools/chat overlay as draggable, resizable translucent panels. No fixed sidebar — everything floats.

**Signature Elements**:
1. Frosted glass panels with subtle backdrop-blur that let the 3D world peek through
2. A "constellation" navigation where related tools are connected by faint dotted lines
3. Smooth corner radii (16px+) on all containers creating a soft, approachable feel

**Interaction Philosophy**: Everything feels weightless and fluid. Panels can be dragged, pinched, and rearranged. Transitions are slow and deliberate (300-400ms). The interface adapts to the user's workflow rather than imposing a fixed layout.

**Animation**: Panels enter with a scale-up from 0.95 + fade. Transitions use cubic-bezier(0.16, 1, 0.3, 1) for that Apple-like deceleration. The prompt bar has a breathing glow animation when AI is processing. Elements use spring animations for repositioning.

**Typography System**: "SF Pro Display" (or "Inter" as web fallback) for all UI text with careful weight differentiation — 700 for headings, 500 for labels, 400 for body. A single font family creates unity; hierarchy comes purely from size and weight.

</text>
<probability>0.04</probability>
</response>

---

<response>
## Idea 3: "Neon Arcade" — Retro-Future Game Studio

<text>

**Design Movement**: Synthwave / Retro-Futurism meets Modern UI. Inspired by arcade cabinets, Tron, and the creative energy of indie game jams. The interface itself feels like a game — playful, energetic, and rewarding.

**Core Principles**:
1. **Play is Creation** — The interface blurs the line between using a tool and playing a game
2. **Chromatic Energy** — Bold neon colors on dark backgrounds create excitement and focus
3. **Achievement-Driven** — UI celebrates every creation milestone with game-like feedback
4. **Layered Glow** — Depth created through light emission rather than shadows

**Color Philosophy**: Deep space black (#0A0A1A) as the void, with a neon gradient system — cyan (#06B6D4) for navigation/structure, magenta (#EC4899) for creation/AI actions, and lime (#84CC16) for success/publish states. Colors are used at high saturation but small surface area to avoid eye strain.

**Layout Paradigm**: A "cockpit" layout — the editor has a fixed bottom toolbar (like a game HUD) with the main viewport above. The AI chat is a slide-up panel from the bottom (like a game console). The home page uses a split layout: left side has the prompt builder as a "mission briefing" card stack, right side shows a live-updating grid of recently created worlds.

**Signature Elements**:
1. Neon underline/border glow effects that trace along UI edges during interactions
2. A "level up" animation when publishing a world — confetti particles in neon colors
3. Pixel-perfect iconography with a slight retro pixel art influence on decorative elements

**Interaction Philosophy**: Every action has game-like feedback — buttons have press states with scale + glow, completions trigger satisfying sound-like visual pulses, and the interface rewards exploration with easter eggs. Hover states are immediate and bold.

**Animation**: Snappy 150-200ms transitions for interactions. AI generation shown as a "loading bar" with scanline effect. Panel reveals use a glitch/static effect for 100ms before resolving. Background has subtle animated grid lines that pulse with activity.

**Typography System**: "Outfit" for headings (geometric, slightly playful), "IBM Plex Sans" for body text (technical, readable). Headings use letter-spacing: -0.02em for tightness; body uses 0.01em for readability. Occasional use of "Press Start 2P" for decorative game-like labels.

</text>
<probability>0.08</probability>
</response>
