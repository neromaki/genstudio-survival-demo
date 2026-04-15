/*
  GenStudio — Recipe Builder Canvas (Intelligence Overhaul)
  
  FEATURES:
  1. Clustered group layout — nodes grouped by category with spark centered
  2. Progressive refinement — descriptions type in, concept art fades in
  3. Visible AI reasoning — inline annotations on connections
  4. Smart contextual suggestions — relationship-aware
  5. Conversational layer — slim prompt bar on canvas
  6. Contextual reactions — edit one node, others update
  7. Smart property controls with ripple effects and warnings
  8. No Emotional DNA / Emotional Radar
  
  DESIGN: Clean white canvas with subtle dot grid, floating white panels,
  Meta blue #1877F2 accents, system font, 12px radius.
*/

import { useState, useRef, useCallback, useEffect, useMemo } from "react";
import { useLocation, useSearch } from "wouter";
import { motion, AnimatePresence } from "framer-motion";
import {
  ZoomIn, ZoomOut, Maximize2, Rocket, Undo2, Redo2,
  Sparkles, ChevronLeft, Send, MessageSquare, Brain,
} from "lucide-react";
import GameNodeCard from "@/components/GameNodeCard";
import NodePalette from "@/components/NodePalette";
import CompiledPrompt from "@/components/CompiledPrompt";
import SparkInput from "@/components/SparkInput";
import VibePicker from "@/components/VibePicker";
import {
  DEMO_NODES, DEMO_CONNECTIONS, ASSETS, CATEGORY_CONFIG, VIBE_OPTIONS,
  compileToPrompt, computeRippleEffects, evaluateWarnings,
  type GameNode, type Connection, type NodeCategory, type ActiveWarning, type VibeOption,
} from "@/lib/gameData";
import { toast } from "sonner";
import { trpc } from "@/lib/trpc";
import SceneView from "@/pages/SceneView";

const CX = 800;
const CY = 600;

/*
  ─── Clustered layout engine ───
  
  Places the spark node at center. Level-1 nodes fan out in a ring
  around the spark, grouped by category. Level-2 nodes extend further
  outward from their parent. Key dimensions:
  
  - Expanded card: ~300px wide × ~400px tall
  - Pill: ~160px wide × ~36px tall
  - Minimum gap between any two node centers: 320px
  - Cluster ring radius: 420px from spark center
  - Level-2 offset: 260px further from parent along the category ray
*/
function computeClusteredPositions(nodes: GameNode[]): Map<string, { x: number; y: number }> {
  const positions = new Map<string, { x: number; y: number }>();
  positions.set("spark", { x: 0, y: 0 });

  // Group non-spark nodes by category
  const categories = new Map<NodeCategory, GameNode[]>();
  nodes.filter(n => n.id !== "spark").forEach(n => {
    const list = categories.get(n.category) || [];
    list.push(n);
    categories.set(n.category, list);
  });

  const categoryOrder: NodeCategory[] = ["mechanic", "environment", "economy", "character", "narrative", "audio", "social", "meta"];
  const activeCategories = categoryOrder.filter(c => categories.has(c));
  const catCount = Math.max(activeCategories.length, 1);
  const angleStep = (2 * Math.PI) / catCount;

  // Scale ring radius based on how many categories we have
  const baseClusterRadius = catCount <= 4 ? 420 : catCount <= 6 ? 480 : 540;

  activeCategories.forEach((cat, catIdx) => {
    const catNodes = categories.get(cat) || [];
    // Start from top (-PI/2) and go clockwise
    const baseAngle = -Math.PI / 2 + catIdx * angleStep;

    const level1 = catNodes.filter(n => n.parentId === "spark");
    const level2 = catNodes.filter(n => n.parentId && n.parentId !== "spark");
    const orphans = catNodes.filter(n => !n.parentId && n.id !== "spark");

    const clusterCenterX = Math.cos(baseAngle) * baseClusterRadius;
    const clusterCenterY = Math.sin(baseAngle) * baseClusterRadius;

    // Spread level-1 siblings perpendicular to the category ray
    const siblingSpacing = 180; // minimum px between sibling centers
    level1.forEach((node, i) => {
      const offset = level1.length > 1
        ? (i - (level1.length - 1) / 2) * siblingSpacing
        : 0;
      const perpAngle = baseAngle + Math.PI / 2;
      positions.set(node.id, {
        x: clusterCenterX + Math.cos(perpAngle) * offset,
        y: clusterCenterY + Math.sin(perpAngle) * offset,
      });
    });

    // Level-2 nodes extend further outward from their parent
    const l2Distance = 260;
    const l2AngularSpread = 0.45; // radians between siblings
    level2.forEach((node, i) => {
      const parentPos = positions.get(node.parentId!);
      if (parentPos) {
        const angularOffset = (i - (level2.length - 1) / 2) * l2AngularSpread;
        const outAngle = baseAngle + angularOffset;
        positions.set(node.id, {
          x: parentPos.x + Math.cos(outAngle) * l2Distance,
          y: parentPos.y + Math.sin(outAngle) * l2Distance,
        });
      }
    });

    // Orphan nodes (no parent) go below the cluster center
    orphans.forEach((node, i) => {
      positions.set(node.id, {
        x: clusterCenterX + (i - (orphans.length - 1) / 2) * siblingSpacing,
        y: clusterCenterY + 160,
      });
    });
  });

  // Collision resolution pass — nudge overlapping nodes apart
  const MIN_DIST = 280; // minimum distance between any two node centers
  const nodeIds = Array.from(positions.keys()).filter(id => id !== "spark");
  for (let pass = 0; pass < 5; pass++) {
    let moved = false;
    for (let i = 0; i < nodeIds.length; i++) {
      for (let j = i + 1; j < nodeIds.length; j++) {
        const a = positions.get(nodeIds[i])!;
        const b = positions.get(nodeIds[j])!;
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        if (dist < MIN_DIST && dist > 0) {
          const push = (MIN_DIST - dist) / 2 + 1;
          const nx = dx / dist;
          const ny = dy / dist;
          a.x -= nx * push;
          a.y -= ny * push;
          b.x += nx * push;
          b.y += ny * push;
          moved = true;
        }
      }
    }
    if (!moved) break;
  }

  return positions;
}

/* ─── Racing template with AI reasoning annotations ─── */
const RACING_PRESET = {
  title: "Kart Racing",
  nodes: [
    { id: "spark", category: "narrative" as NodeCategory, title: "Kart Racing", description: "Colorful kart racing with power-ups, track hazards, and split-screen multiplayer.", x: 0, y: 0, children: ["mech-physics", "env-tracks", "econ-items", "char-racers"], emotions: {}, isExpanded: true },
    
    // Level 1 — mechanics cluster
    { id: "mech-physics", category: "mechanic" as NodeCategory, title: "Vehicle Physics", description: "Drift mechanics, boost pads, and weight-based handling for different kart types.", x: 0, y: 0, children: ["mech-drift", "mech-boost"], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "Top Speed", value: 120, unit: "km/h", controlType: "slider" as const, min: 60, max: 240, step: 5, aiReason: "120 km/h balances excitement with control for casual players. Professional racers prefer 160+, but casual audiences lose control above 140." },
      { key: "Acceleration", value: 0.8, unit: "g", controlType: "slider" as const, min: 0.2, max: 1.5, step: 0.1, aiReason: "0.8g provides snappy acceleration that feels responsive without being twitchy. Lower values feel sluggish, higher values reduce skill expression." },
      { key: "Drift Angle", value: 45, unit: "°", controlType: "slider" as const, min: 15, max: 75, step: 5, aiReason: "45° drift angle creates visually dramatic drifts while maintaining predictable trajectories. Wider angles suit arcade, tighter suits simulation." },
      { key: "Weight Classes", value: "Light / Medium / Heavy", controlType: "dropdown" as const, options: ["Light / Medium / Heavy", "Feather / Standard / Tank", "Single Class"], aiReason: "Three weight classes provide meaningful choice without overwhelming new players. Each class creates a distinct playstyle." },
    ], suggestedChildren: [{ category: "mechanic" as NodeCategory, title: "Collision System", description: "Bump physics, spin-outs, and recovery mechanics when karts collide at high speed" }] },
    
    // Level 1 — environment cluster
    { id: "env-tracks", category: "environment" as NodeCategory, title: "Track Environments", description: "Rainbow roads, jungle circuits, underwater tunnels, and volcanic shortcuts.", imageUrl: ASSETS.ruins, x: 0, y: 0, children: ["env-hazards"], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "Track Count", value: 16, controlType: "stepper" as const, min: 4, max: 32, step: 4, aiReason: "16 tracks across 4 cups is the genre standard. Fewer feels thin, more requires significant content investment." },
      { key: "Biomes", value: "Jungle / Ocean / Volcano / Sky", controlType: "dropdown" as const, options: ["Jungle / Ocean / Volcano / Sky", "City / Desert / Arctic / Space", "Forest / Beach / Mountain / Underground"], aiReason: "Four visually distinct biomes ensure each cup feels unique. Jungle/Ocean/Volcano/Sky covers the full environmental spectrum." },
      { key: "Lap Count", value: 3, controlType: "stepper" as const, min: 1, max: 5, step: 1, aiReason: "3 laps is the sweet spot — enough for comebacks and strategy, short enough to maintain excitement." },
      { key: "Shortcut Density", value: "2-3 per track", controlType: "text" as const, aiReason: "2-3 shortcuts reward exploration without making the optimal path too obscure for new players." },
    ], suggestedChildren: [{ category: "environment" as NodeCategory, title: "Weather Effects", description: "Rain reduces grip, snow creates ice patches, sandstorms limit visibility" }] },
    
    // Level 1 — economy cluster
    { id: "econ-items", category: "economy" as NodeCategory, title: "Item System", description: "Collectible power-ups: speed boost, shield, homing missile, banana peel.", x: 0, y: 0, children: ["econ-rarity"], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "Item Slots", value: 1, controlType: "stepper" as const, min: 1, max: 3, step: 1, aiReason: "Single item slot keeps decisions simple and races fast-paced. Multiple slots add strategic depth but slow the action." },
      { key: "Drop Rate", value: "Position-based", controlType: "dropdown" as const, options: ["Position-based", "Random", "Skill-based", "Hybrid"], aiReason: "Position-based drops create natural catch-up mechanics — leaders get weaker items, trailing racers get powerful ones." },
      { key: "Unique Items", value: 12, controlType: "stepper" as const, min: 6, max: 20, step: 1, aiReason: "12 unique items provides enough variety for strategic depth without overwhelming players with too many options to learn." },
      { key: "Stack Limit", value: "No stacking", controlType: "dropdown" as const, options: ["No stacking", "Stack up to 2", "Stack up to 3"], aiReason: "No stacking prevents item hoarding and keeps races dynamic — use it or lose it." },
    ], suggestedChildren: [{ category: "economy" as NodeCategory, title: "Shop System", description: "Spend race winnings on kart upgrades, paint jobs, and character cosmetics" }] },
    
    // Level 1 — character cluster
    { id: "char-racers", category: "character" as NodeCategory, title: "Racer Roster", description: "8 unique characters with different stats: speed, acceleration, handling, weight.", imageUrl: ASSETS.bearHero, x: 0, y: 0, children: ["char-skins"], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "Roster Size", value: 8, controlType: "stepper" as const, min: 4, max: 20, step: 1, aiReason: "8 racers is enough for variety in 8-player races while keeping each character memorable and distinct." },
      { key: "Weight Classes", value: 4, controlType: "stepper" as const, min: 2, max: 6, step: 1, aiReason: "4 weight classes (feather, light, medium, heavy) create meaningful stat trade-offs without excessive complexity." },
      { key: "Unique Abilities", value: "1 per racer", controlType: "dropdown" as const, options: ["1 per racer", "2 per racer", "None"], aiReason: "One unique ability per racer creates identity without balance nightmares. Two abilities exponentially increases balancing work." },
      { key: "Unlock Method", value: "Cup victories", controlType: "dropdown" as const, options: ["Cup victories", "Star collection", "Purchase only", "Level progression"], aiReason: "Cup victories tie unlocks to skill progression, creating natural goals and a sense of accomplishment." },
    ], suggestedChildren: [{ category: "character" as NodeCategory, title: "Rival AI", description: "Personality-driven AI racers with unique racing strategies and trash talk" }] },
    
    // Level 2 — deeper nodes
    { id: "mech-drift", category: "mechanic" as NodeCategory, title: "Drift System", description: "Hold drift for boost, angle affects trajectory. Three-stage charge for bigger boost.", x: 0, y: 0, children: [], parentId: "mech-physics", emotions: {}, isExpanded: false, properties: [
      { key: "Charge Stages", value: 3, controlType: "stepper" as const, min: 1, max: 5, step: 1, aiReason: "3 charge stages create a clear skill ladder — beginners get stage 1, experts master the timing for stage 3." },
      { key: "Min Boost", value: "+15%", controlType: "text" as const, unit: "speed", aiReason: "15% minimum boost makes even basic drifts feel rewarding and worth attempting." },
      { key: "Max Boost", value: "+40%", controlType: "text" as const, unit: "speed", aiReason: "40% max boost creates a dramatic speed difference that rewards mastery without breaking track design." },
      { key: "I-Frames", value: "None", controlType: "dropdown" as const, options: ["None", "0.2s", "0.5s"], aiReason: "No invincibility frames during drift keeps the risk/reward tension high — you can be hit mid-drift." },
    ] },
    { id: "mech-boost", category: "mechanic" as NodeCategory, title: "Boost Pads", description: "Placed on track, timing-based activation. Chain boosts for combo multiplier.", x: 0, y: 0, children: [], parentId: "mech-physics", emotions: {}, isExpanded: false, properties: [
      { key: "Speed Bonus", value: "+25%", controlType: "text" as const, aiReason: "25% speed bonus is noticeable but not overwhelming — it rewards track knowledge without punishing missed pads too harshly." },
      { key: "Duration", value: 2.5, unit: "sec", controlType: "slider" as const, min: 0.5, max: 5, step: 0.5, aiReason: "2.5 seconds is long enough to feel impactful but short enough that pad placement matters." },
      { key: "Chain Multiplier", value: "1.5x per chain", controlType: "text" as const, aiReason: "1.5x chain multiplier rewards consecutive pad hits, creating a skill-based speed optimization meta." },
      { key: "Cooldown", value: "None", controlType: "dropdown" as const, options: ["None", "2s", "5s"], aiReason: "No cooldown allows creative routing through multiple pads — a key skill differentiator." },
    ] },
    { id: "env-hazards", category: "environment" as NodeCategory, title: "Dynamic Hazards", description: "Falling rocks, oil slicks, moving barriers. Hazards change each lap.", x: 0, y: 0, children: [], parentId: "env-tracks", emotions: {}, isExpanded: false, properties: [
      { key: "Hazard Types", value: 6, controlType: "stepper" as const, min: 2, max: 12, step: 1, aiReason: "6 hazard types provide enough variety for 16 tracks while being learnable within a few play sessions." },
      { key: "Damage", value: "Spin-out (1.5s)", controlType: "dropdown" as const, options: ["Spin-out (1.5s)", "Spin-out (2.0s)", "Speed penalty (-30%)", "Item loss"], aiReason: "1.5s spin-out is punishing enough to avoid but not so harsh that a single hit ruins a race." },
      { key: "Spawn Pattern", value: "Per-lap rotation", controlType: "dropdown" as const, options: ["Per-lap rotation", "Random", "Fixed positions", "Progressive difficulty"], aiReason: "Per-lap rotation prevents memorization while still being learnable — each lap brings a new pattern." },
      { key: "Avoidable", value: "Yes", controlType: "toggle" as const, aiReason: "All hazards should be avoidable with skill — unavoidable damage feels unfair and reduces player agency." },
    ] },
    { id: "econ-rarity", category: "economy" as NodeCategory, title: "Rarity Tiers", description: "Common, rare, legendary power-ups with different effects and visual flair.", x: 0, y: 0, children: [], parentId: "econ-items", emotions: {}, isExpanded: false, properties: [
      { key: "Tiers", value: "Common / Rare / Legendary", controlType: "dropdown" as const, options: ["Common / Rare / Legendary", "Common / Uncommon / Rare / Epic", "Standard / Premium"], aiReason: "Three tiers (Common/Rare/Legendary) is the simplest model that still creates excitement around drops." },
      { key: "Drop Weights", value: "60% / 30% / 10%", controlType: "dropdown" as const, options: ["60% / 30% / 10%", "70% / 25% / 5%", "50% / 35% / 15%"], aiReason: "60/30/10 split makes legendary items rare enough to be exciting but common enough to see in most races." },
      { key: "Visual Flair", value: "Glow + particles", controlType: "text" as const, aiReason: "Glow and particle effects make rarity immediately readable at a glance during fast-paced races." },
      { key: "Power Scaling", value: "1x / 2x / 3x", controlType: "text" as const, aiReason: "Linear power scaling (1x/2x/3x) is predictable and easy to balance across all race scenarios." },
    ] },
    { id: "char-skins", category: "character" as NodeCategory, title: "Unlockable Skins", description: "Cosmetic variants earned through gameplay milestones and seasonal events.", x: 0, y: 0, children: [], parentId: "char-racers", emotions: {}, isExpanded: false, properties: [
      { key: "Skins Per Racer", value: 5, controlType: "stepper" as const, min: 2, max: 10, step: 1, aiReason: "5 skins per racer gives meaningful collection depth (40 total for 8 racers) without excessive art production." },
      { key: "Seasonal Skins", value: 2, unit: "per season", controlType: "stepper" as const, min: 1, max: 4, step: 1, aiReason: "2 seasonal skins per season creates FOMO-driven engagement without overwhelming the cosmetic economy." },
      { key: "Unlock Source", value: "Milestones + Events", controlType: "dropdown" as const, options: ["Milestones + Events", "Purchase only", "Random drops", "Battle pass"], aiReason: "Milestones + Events rewards dedicated players while seasonal events bring back lapsed users." },
      { key: "Tradeable", value: "No", controlType: "toggle" as const, aiReason: "Non-tradeable skins preserve their achievement value and prevent real-money trading markets." },
    ] },
  ] as GameNode[],
  connections: [
    { from: "spark", to: "mech-physics", label: "core loop", reasoning: "Racing games need a physics system as the foundation of the core gameplay loop" },
    { from: "spark", to: "env-tracks", label: "world", reasoning: "Diverse track environments create variety and replayability" },
    { from: "spark", to: "econ-items", label: "power-ups", reasoning: "Item systems add strategic depth and catch-up mechanics to races" },
    { from: "spark", to: "char-racers", label: "roster", reasoning: "Distinct characters give players identity and encourage collection" },
    { from: "mech-physics", to: "mech-drift", label: "drift", reasoning: "Drifting is the skill-expression mechanic that separates good racers" },
    { from: "mech-physics", to: "mech-boost", label: "speed", reasoning: "Boost pads reward track knowledge and create risk/reward moments" },
    { from: "env-tracks", to: "env-hazards", label: "danger", reasoning: "Dynamic hazards prevent track memorization and keep races unpredictable" },
    { from: "econ-items", to: "econ-rarity", label: "tiers", reasoning: "Rarity tiers create excitement and strategic decision-making" },
    { from: "char-racers", to: "char-skins", label: "cosmetics", reasoning: "Cosmetics drive long-term engagement and self-expression" },
    // Cross-connections
    { from: "econ-items", to: "char-skins", label: "unlocks", reasoning: "Items connect to cosmetics through the unlock/reward loop" },
    { from: "mech-physics", to: "env-hazards", reasoning: "Physics interactions with hazards create emergent gameplay moments" },
  ] as (Connection & { reasoning?: string })[],
};

/* ─── Don't Starve / Survival Horror preset ─── */
const SURVIVAL_PRESET = {
  title: "Don't Starve",
  nodes: [
    // ── Spark ──
    { id: "spark", category: "narrative" as NodeCategory, title: "Don't Starve", description: "A gothic-whimsical wilderness survival where you gather, craft, cook, and endure against hunger, sanity loss, and the creatures of the night. Hand-drawn Tim Burton aesthetic.", x: 0, y: 0, children: ["mech-survival", "mech-crafting", "mech-combat", "econ-resources", "econ-inventory", "env-constant", "env-seasons", "env-caves", "env-daynight", "narr-story", "char-roster"], emotions: {}, isExpanded: true },

    // ── Mechanic cluster ──
    { id: "mech-survival", category: "mechanic" as NodeCategory, title: "Survival Meters", description: "Three vital stats: Hunger (stomach), Health (heart), and Sanity (brain). Each drains from different sources. Reaching zero in any means death or madness.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "maxHealth", value: 150, controlType: "stepper" as const, min: 50, max: 300, step: 10, aiReason: "150 HP creates enough buffer for mistakes without making combat trivial." },
      { key: "maxHunger", value: 150, controlType: "stepper" as const, min: 50, max: 300, step: 10, aiReason: "150 hunger drains at a rate that requires active foraging without constant interruption." },
      { key: "hungerDrainRate", value: 75, unit: "/day", controlType: "slider" as const, min: 20, max: 150, step: 5, aiReason: "75/day forces meaningful food decisions — you must eat roughly twice per day." },
      { key: "healthRegenRate", value: 0.6, unit: "/min", controlType: "slider" as const, min: 0, max: 5, step: 0.1, aiReason: "Slow regen at 0.6/min means healing items matter — you can't just wait out damage." },
      { key: "deathConsequence", value: "Permadeath", controlType: "dropdown" as const, options: ["Permadeath", "Respawn at touchstone", "Ghost mode"], aiReason: "Permadeath is the soul of Don't Starve — every decision carries real weight." },
    ] },
    { id: "mech-crafting", category: "mechanic" as NodeCategory, title: "Crafting System", description: "Combine foraged materials into tools, structures, and survival gear. Recipes unlock through Science Machine and Alchemy Engine tiers. Prototyping a recipe once memorises it forever.", x: 0, y: 0, children: ["mech-science", "mech-cooking", "mech-base"], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "craftingTiers", value: 3, controlType: "stepper" as const, min: 1, max: 5, step: 1, aiReason: "3 tiers (hand-craft, Science Machine, Alchemy Engine) create a clear progression ladder." },
      { key: "recipeMemory", value: "Permanent", controlType: "dropdown" as const, options: ["Permanent", "Per-session", "Requires station"], aiReason: "Permanent recipe memory rewards exploration — finding a station once unlocks it forever." },
      { key: "uniqueRecipes", value: 120, controlType: "stepper" as const, min: 40, max: 200, step: 10, aiReason: "120 recipes provides depth without overwhelming new players in the first few hours." },
    ] },
    { id: "mech-combat", category: "mechanic" as NodeCategory, title: "Combat & Creatures", description: "Kite-based combat with attack-dodge rhythm. Spiders, hounds, treeguards, and seasonal bosses. Armor absorbs damage. Weapons degrade. Every fight is a risk-reward calculation.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "combatStyle", value: "Kite (hit-and-run)", controlType: "dropdown" as const, options: ["Kite (hit-and-run)", "Tank", "Stealth"], aiReason: "Kite combat rewards patience and timing — it's accessible but has high skill ceiling." },
      { key: "playerBaseHP", value: 150, controlType: "slider" as const, min: 50, max: 300, step: 10, aiReason: "150 HP is enough to survive a few hits but not enough to tank carelessly." },
      { key: "weaponDurability", value: true, controlType: "toggle" as const, aiReason: "Weapon degradation creates constant resource pressure and meaningful inventory decisions." },
      { key: "armorAbsorption", value: 80, unit: "%", controlType: "slider" as const, min: 20, max: 95, step: 5, aiReason: "80% absorption makes armor feel impactful while still requiring evasion." },
      { key: "houndWaveInterval", value: 8, unit: "days", controlType: "stepper" as const, min: 3, max: 20, step: 1, aiReason: "Hound waves every 8 days create predictable but escalating pressure." },
      { key: "bossCount", value: 4, controlType: "stepper" as const, min: 2, max: 10, step: 1, aiReason: "4 seasonal bosses give each season a climactic encounter without oversaturation." },
    ] },

    // ── Mechanic level-2 ──
    { id: "mech-science", category: "mechanic" as NodeCategory, title: "Science & Alchemy", description: "Build a Science Machine to unlock Tier 1 recipes, then an Alchemy Engine for advanced items. Each tier gates progressively powerful tools, armor, and magic items.", x: 0, y: 0, children: [], parentId: "mech-crafting", emotions: {}, isExpanded: false, properties: [
      { key: "scienceMachineCost", value: "Gold + Wood + Rocks", controlType: "text" as const, aiReason: "Common materials ensure players can build the Science Machine in the first few days." },
      { key: "alchemyEngineCost", value: "Boards + Cut Stone + Gold", controlType: "text" as const, aiReason: "Processed materials gate the Alchemy Engine behind meaningful early-game investment." },
    ] },
    { id: "mech-cooking", category: "mechanic" as NodeCategory, title: "Crock Pot Cooking", description: "Combine up to 4 ingredients in a Crock Pot to create meals with powerful buffs. Recipes follow hidden rules — wrong combos produce wet goop. Drying racks preserve jerky.", x: 0, y: 0, children: [], parentId: "mech-crafting", emotions: {}, isExpanded: false, properties: [
      { key: "ingredientSlots", value: 4, controlType: "stepper" as const, min: 2, max: 6, step: 1, aiReason: "4 slots creates a combinatorial recipe space that rewards experimentation." },
      { key: "uniqueRecipes", value: 50, controlType: "stepper" as const, min: 20, max: 100, step: 5, aiReason: "50 crock pot recipes provides discovery depth across a full playthrough." },
      { key: "failResult", value: "Wet Goop", controlType: "text" as const, aiReason: "A universal fail state (Wet Goop) teaches players that ingredient order matters without harsh punishment." },
    ] },
    { id: "mech-base", category: "mechanic" as NodeCategory, title: "Base Building", description: "Construct walls, flooring, lightning rods, ice boxes, and chests. Organise a defensible camp with fire pits, drying racks, and crock pots. Location choice is critical.", x: 0, y: 0, children: [], parentId: "mech-crafting", emotions: {}, isExpanded: false, properties: [
      { key: "wallTypes", value: 4, controlType: "stepper" as const, min: 2, max: 8, step: 1, aiReason: "4 wall types (hay, wood, stone, marble) create a clear defensive upgrade path." },
      { key: "structureLimit", value: "None", controlType: "dropdown" as const, options: ["None", "Per-chunk limit", "Global limit"], aiReason: "No structure limit lets players build elaborate bases — a core fantasy of the genre." },
    ] },
    { id: "mech-magic", category: "mechanic" as NodeCategory, title: "Magic & Shadow Crafting", description: "Prestihatitator and Shadow Manipulator unlock nightmare fuel recipes. Dark magic items trade sanity for power — nightmare armor, dark swords, life-giving amulets.", x: 0, y: 0, children: [], parentId: "mech-crafting", emotions: {}, isExpanded: false, properties: [
      { key: "sanityTradeCost", value: "High", controlType: "dropdown" as const, options: ["High", "Medium", "Low"], aiReason: "High sanity cost for magic items creates a meaningful risk-reward trade-off." },
      { key: "nightmareFuelSource", value: "Insane creatures + Ruins", controlType: "text" as const, aiReason: "Tying nightmare fuel to dangerous sources makes magic feel earned and risky." },
    ] },

    // ── Economy cluster ──
    { id: "econ-resources", category: "economy" as NodeCategory, title: "Resource Gathering", description: "Chop trees for logs, mine rocks for stone and gold, pick grass and twigs. Resources are finite per area but renewable over time. Inventory slots are precious.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "resourceRespawnRate", value: "Seasonal", controlType: "dropdown" as const, options: ["Seasonal", "Fixed timer", "Never", "On rain"], aiReason: "Seasonal respawn ties resource availability to the game's core time system." },
      { key: "stackSize", value: 40, controlType: "stepper" as const, min: 10, max: 100, step: 5, aiReason: "Stack size of 40 creates meaningful inventory management without constant frustration." },
    ] },
    { id: "econ-inventory", category: "economy" as NodeCategory, title: "Inventory & Storage", description: "Limited backpack slots force hard choices. Chests expand storage at base. Bundling Wraps compress items. The Krampus Sack is the ultimate prize — 14 slots.", x: 0, y: 0, children: ["econ-pigking"], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "baseSlots", value: 15, controlType: "stepper" as const, min: 8, max: 30, step: 1, aiReason: "15 base slots forces constant prioritisation — the core tension of survival inventory." },
      { key: "backpackSlots", value: 8, controlType: "stepper" as const, min: 4, max: 14, step: 1, aiReason: "8 extra backpack slots doubles capacity but costs the armour slot — a meaningful trade." },
      { key: "chestSlots", value: 9, controlType: "stepper" as const, min: 6, max: 20, step: 1, aiReason: "9-slot chests require multiple chests for a full base, creating satisfying organisation gameplay." },
    ] },

    // ── Economy level-2 ──
    { id: "econ-pigking", category: "economy" as NodeCategory, title: "Pig King & Trading", description: "Trade trinkets, meat, and gold with the Pig King. Certain items fetch premium prices. The economy is barter-based — no currency, just material exchange.", x: 0, y: 0, children: [], parentId: "econ-inventory", emotions: {}, isExpanded: false, properties: [
      { key: "goldPerMeat", value: 1, controlType: "stepper" as const, min: 1, max: 5, step: 1, aiReason: "1 gold per meat keeps the exchange rate balanced and prevents gold farming exploits." },
      { key: "trinketBonus", value: "Variable", controlType: "text" as const, aiReason: "Variable trinket values create exciting discoveries when you find a high-value item." },
    ] },

    // ── Environment cluster ──
    { id: "env-constant", category: "environment" as NodeCategory, title: "The Constant", description: "A procedurally generated wilderness divided into biomes connected by paths. Each world is unique. Explore to find resources, set pieces, and the portal to the caves.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "worldSize", value: "Default", controlType: "dropdown" as const, options: ["Small", "Default", "Large", "Huge"], aiReason: "Default size balances exploration time with resource density for a standard playthrough." },
      { key: "biomeCount", value: 8, controlType: "stepper" as const, min: 4, max: 16, step: 1, aiReason: "8 biomes ensures each world feels varied without diluting resource density." },
      { key: "proceduralSeed", value: "Random", controlType: "text" as const, aiReason: "Random seeds ensure every run feels fresh — a key replayability driver." },
    ] },
    { id: "env-seasons", category: "environment" as NodeCategory, title: "Seasonal Cycles", description: "Autumn is forgiving. Winter freezes and starves. Spring floods and rains. Summer scorches and ignites. Each season lasts ~20 days and demands different strategies.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "autumnLength", value: 20, unit: "days", controlType: "stepper" as const, min: 10, max: 40, step: 5, aiReason: "20 days of Autumn gives new players time to establish a base before the first winter." },
      { key: "winterLength", value: 15, unit: "days", controlType: "stepper" as const, min: 10, max: 30, step: 5, aiReason: "15-day winter is long enough to be threatening but short enough to survive with preparation." },
      { key: "summerHeatDamage", value: true, controlType: "toggle" as const, aiReason: "Heat damage in summer creates a distinct challenge that requires different gear than winter cold." },
    ] },
    { id: "env-caves", category: "environment" as NodeCategory, title: "Caves & Ruins", description: "Underground biome with permanent darkness, glowing mushrooms, bunnymen, and ancient ruins. The Ruins hold the Ancient Guardian and powerful relics. High risk, high reward.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "lightRequired", value: true, controlType: "toggle" as const, aiReason: "Mandatory light sources in caves create constant resource pressure and tension." },
      { key: "ruinsDepth", value: 2, controlType: "stepper" as const, min: 1, max: 4, step: 1, aiReason: "2-layer ruins depth creates a sense of descent and escalating danger." },
    ] },
    { id: "env-daynight", category: "environment" as NodeCategory, title: "Day-Night Cycle", description: "Day is safe for gathering. Dusk brings twilight. Night is pitch black — Charlie kills instantly without light. Fire, torches, and lanterns are non-negotiable.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "dayLength", value: 8, unit: "min", controlType: "slider" as const, min: 3, max: 15, step: 1, aiReason: "8-minute days balance gathering time with the urgency of preparing for night." },
      { key: "nightDanger", value: "Instant kill (Charlie)", controlType: "dropdown" as const, options: ["Instant kill (Charlie)", "Heavy damage", "Sanity drain only"], aiReason: "Instant kill at night is Don't Starve's signature mechanic — it makes light a survival necessity." },
    ] },

    // ── Narrative cluster ──
    { id: "narr-story", category: "narrative" as NodeCategory, title: "Maxwell's Story", description: "The Codex Umbra, the Nightmare Throne, and the mystery of how you arrived in The Constant. Piece together the lore through adventure mode's five chapters.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "adventureChapters", value: 5, controlType: "stepper" as const, min: 3, max: 10, step: 1, aiReason: "5 chapters provides a satisfying story arc without overstaying its welcome." },
      { key: "loreDelivery", value: "Environmental + Items", controlType: "dropdown" as const, options: ["Environmental + Items", "Cutscenes", "Dialogue only"], aiReason: "Environmental storytelling fits the game's tone — the world tells the story, not exposition." },
    ] },

    // ── Character cluster ──
    { id: "char-roster", category: "character" as NodeCategory, title: "Character Roster", description: "Wilson the Gentleman Scientist, Willow the Firestarter, Wolfgang the Strongman, Wendy and Abigail, WX-78 the Robot, Wickerbottom the Librarian. Each has unique perks and drawbacks.", x: 0, y: 0, children: ["char-perks"], parentId: "spark", emotions: {}, isExpanded: false, properties: [
      { key: "rosterSize", value: 7, controlType: "stepper" as const, min: 4, max: 15, step: 1, aiReason: "7 base characters provides meaningful choice while keeping each character distinct and memorable." },
      { key: "unlockMethod", value: "Experience points", controlType: "dropdown" as const, options: ["Experience points", "All unlocked", "Adventure mode"], aiReason: "XP unlocks reward playtime and give new players a progression goal beyond survival." },
    ] },

    // ── Character level-2 ──
    { id: "char-perks", category: "character" as NodeCategory, title: "Character Perks", description: "Wilson grows a beard for warmth. Willow is immune to fire. Wolfgang gets stronger when full. WX-78 upgrades by eating gears — each character changes the entire survival strategy.", x: 0, y: 0, children: [], parentId: "char-roster", emotions: {}, isExpanded: false, properties: [
      { key: "uniquePerksPerChar", value: 3, controlType: "stepper" as const, min: 1, max: 6, step: 1, aiReason: "3 perks per character creates a distinct identity without overwhelming the design space." },
      { key: "drawbackRequired", value: true, controlType: "toggle" as const, aiReason: "Every character must have a meaningful drawback — asymmetry creates interesting choice." },
    ] },
  ] as GameNode[],
  connections: [
    { from: "spark", to: "mech-survival", label: "core loop", reasoning: "Survival meters are the heartbeat of every decision in the game" },
    { from: "spark", to: "mech-crafting", label: "crafting", reasoning: "Crafting is the primary progression system — it turns raw resources into survival capability" },
    { from: "spark", to: "mech-combat", label: "combat", reasoning: "Combat defines the threat model and risk-reward of exploration" },
    { from: "spark", to: "econ-resources", label: "gather", reasoning: "Resource gathering feeds every other system in the game" },
    { from: "spark", to: "econ-inventory", label: "inventory", reasoning: "Inventory limits are the primary tension mechanic — every slot is a decision" },
    { from: "spark", to: "env-constant", label: "world", reasoning: "The procedural world is the stage on which all survival drama plays out" },
    { from: "spark", to: "env-seasons", label: "seasons", reasoning: "Seasons create a meta-rhythm that forces strategic adaptation" },
    { from: "spark", to: "env-caves", label: "depth", reasoning: "Caves provide high-risk high-reward content for experienced players" },
    { from: "spark", to: "env-daynight", label: "day/night", reasoning: "The day-night cycle is the most immediate survival pressure" },
    { from: "spark", to: "narr-story", label: "lore", reasoning: "Maxwell's story gives the survival a narrative purpose" },
    { from: "spark", to: "char-roster", label: "characters", reasoning: "Character choice defines the entire playstyle and replayability" },
    { from: "mech-crafting", to: "mech-science", label: "tier 1", reasoning: "Science Machine is the gateway to the crafting progression ladder" },
    { from: "mech-crafting", to: "mech-cooking", label: "food", reasoning: "Crock Pot cooking is the primary way to efficiently restore all three survival meters" },
    { from: "mech-crafting", to: "mech-base", label: "shelter", reasoning: "Base building converts the wilderness into a safe haven" },
    { from: "mech-crafting", to: "mech-magic", label: "endgame", reasoning: "Shadow crafting is the endgame progression tier" },
    { from: "econ-inventory", to: "econ-pigking", label: "trade", reasoning: "The Pig King is the only way to convert excess items into gold" },
    { from: "char-roster", to: "char-perks", label: "identity", reasoning: "Unique perks are what make each character feel meaningfully different" },
    // Cross-connections
    { from: "mech-survival", to: "env-seasons", reasoning: "Seasons directly attack all three survival meters in different ways" },
    { from: "mech-survival", to: "env-daynight", reasoning: "Night threatens sanity and health simultaneously" },
    { from: "econ-resources", to: "mech-crafting", reasoning: "Resources are the raw input for the entire crafting system" },
    { from: "mech-combat", to: "env-caves", reasoning: "Combat mastery is required to survive the Ruins" },
    { from: "mech-cooking", to: "mech-survival", reasoning: "Cooked meals are the most efficient way to restore hunger and health" },
  ] as (Connection & { reasoning?: string })[],
};

function generateGenericPreset(templateId: string, templateName: string) {
  return {
    title: templateName,
    nodes: [
      { id: "spark", category: "narrative" as NodeCategory, title: templateName, description: `A ${templateName.toLowerCase()} game recipe. Click nodes to expand and explore.`, x: 0, y: 0, children: ["node-1", "node-2", "node-3", "node-4"], emotions: {}, isExpanded: true },
      { id: "node-1", category: "mechanic" as NodeCategory, title: "Core Mechanic", description: "The primary gameplay loop and player interactions.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false },
      { id: "node-2", category: "environment" as NodeCategory, title: "World Design", description: "The setting, atmosphere, and visual style of the game world.", imageUrl: ASSETS.ruins, x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false },
      { id: "node-3", category: "character" as NodeCategory, title: "Player Character", description: "The protagonist and their abilities, progression, and visual design.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false },
      { id: "node-4", category: "economy" as NodeCategory, title: "Reward System", description: "Progression, loot, currency, and player motivation loops.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: false },
    ] as GameNode[],
    connections: [
      { from: "spark", to: "node-1", label: "core loop", reasoning: "Every game needs a primary mechanic that defines the experience" },
      { from: "spark", to: "node-2", label: "world", reasoning: "The world establishes mood, theme, and player immersion" },
      { from: "spark", to: "node-3", label: "protagonist", reasoning: "Players need an avatar to project themselves into the game" },
      { from: "spark", to: "node-4", label: "rewards", reasoning: "Reward systems sustain motivation and create progression loops" },
    ] as (Connection & { reasoning?: string })[],
  };
}

const TEMPLATE_NAMES: Record<string, string> = {
  racing: "Kart Racing", obby: "Obstacle Course", shooter: "Arena Shooter",
  survival: "Survival Horror", puzzle: "Puzzle Platformer", rpg: "Action RPG",
};

/* ─── Progressive refinement: typewriter effect for descriptions ─── */
function useTypewriter(text: string, enabled: boolean, speed = 20) {
  const [displayed, setDisplayed] = useState(enabled ? "" : text);
  const [isTyping, setIsTyping] = useState(false);
  
  useEffect(() => {
    if (!enabled) { setDisplayed(text); return; }
    setIsTyping(true);
    setDisplayed("");
    let i = 0;
    const interval = setInterval(() => {
      i++;
      setDisplayed(text.slice(0, i));
      if (i >= text.length) {
        clearInterval(interval);
        setIsTyping(false);
      }
    }, speed);
    return () => clearInterval(interval);
  }, [text, enabled, speed]);
  
  return { displayed, isTyping };
}

/* ─── Conversational AI responses (canned) ─── */
const CANVAS_AI_RESPONSES: Record<string, { action: string; nodeUpdates?: { id: string; title?: string; description?: string }[]; newNode?: GameNode; newConnection?: Connection & { reasoning?: string }; message: string }> = {
  "add a boss fight": {
    action: "add_node",
    newNode: { id: "mech-boss", category: "mechanic", title: "Boss Encounters", description: "End-of-cup boss races against oversized rivals with unique attack patterns and arena hazards.", x: 0, y: 0, children: [], parentId: "mech-physics", emotions: {}, isExpanded: true },
    newConnection: { from: "mech-physics", to: "mech-boss", label: "challenge", reasoning: "Boss encounters test all the physics skills players have learned" },
    message: "Added Boss Encounters as a mechanic node. It connects to Vehicle Physics since boss fights test the player's mastery of the physics system.",
  },
  "make it darker": {
    action: "update_nodes",
    nodeUpdates: [
      { id: "env-tracks", description: "Abandoned highways through fog, haunted fairgrounds at midnight, flooded tunnels with flickering lights." },
      { id: "env-hazards", description: "Ghost karts that phase through walls, oil slicks that look like shadows, barriers that appear from darkness." },
      { id: "spark", description: "Dark, atmospheric kart racing through haunted tracks with supernatural hazards and eerie power-ups." },
    ],
    message: "Darkened the tone across environment and hazard nodes. Track descriptions now feature fog, haunted settings, and supernatural elements.",
  },
  "add multiplayer": {
    action: "add_node",
    newNode: { id: "social-mp", category: "social", title: "Multiplayer Modes", description: "4-player split-screen, 8-player online races, team relay mode, and asynchronous ghost challenges.", x: 0, y: 0, children: [], parentId: "spark", emotions: {}, isExpanded: true },
    newConnection: { from: "spark", to: "social-mp", label: "social", reasoning: "Racing games thrive on competition — multiplayer is essential for longevity" },
    message: "Added Multiplayer Modes as a social node. Connected to the core concept since competitive racing is the heart of the genre.",
  },
};

export default function RecipeBuilder() {
  const [, navigate] = useLocation();
  const search = useSearch();
  const params = new URLSearchParams(search);
  const templateId = params.get("template");
  const sparkParam = params.get("spark");

  const [activeView, setActiveView] = useState<"canvas" | "scene">("canvas");
  const [nodes, setNodes] = useState<GameNode[]>([]);
  const [connections, setConnections] = useState<(Connection & { reasoning?: string })[]>([]);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [showCompiled, setShowCompiled] = useState(false);
  const [scale, setScale] = useState(0.65);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [isPanning, setIsPanning] = useState(false);
  const panStartRef = useRef({ x: 0, y: 0 });
  const panPointerId = useRef<number | null>(null);
  const canvasRef = useRef<HTMLDivElement>(null);
  const [recipeName, setRecipeName] = useState("");
  const [showConversation, setShowConversation] = useState(false);
  const [conversationInput, setConversationInput] = useState("");
  const [aiMessages, setAiMessages] = useState<{ role: "user" | "ai"; text: string }[]>([]);
  const [isAiThinking, setIsAiThinking] = useState(false);
  const [hoveredConnection, setHoveredConnection] = useState<string | null>(null);
  const [progressiveNodes, setProgressiveNodes] = useState<Set<string>>(new Set());
  const [ripplingNodes, setRipplingNodes] = useState<Set<string>>(new Set());
  const [activeWarnings, setActiveWarnings] = useState<ActiveWarning[]>([]);
  const [recipeDescription, setRecipeDescription] = useState("");
  const [generatedChildrenFor, setGeneratedChildrenFor] = useState<Set<string>>(new Set());

  // LLM mutations
  const generateRecipeMutation = trpc.generate.recipe.useMutation();
  const generateChildrenMutation = trpc.generate.children.useMutation();

  const [phase, setPhase] = useState<"spark" | "decomposing" | "blooming" | "ready">(
    () => {
      const p = new URLSearchParams(window.location.search);
      return p.get("template") ? "blooming" : "spark";
    }
  );
  
  const [bloomedNodeIds, setBloomedNodeIds] = useState<Set<string>>(new Set());
  const [drawnConnectionIds, setDrawnConnectionIds] = useState<Set<string>>(new Set());
  const [placementCategory, setPlacementCategory] = useState<NodeCategory | null>(null);

  // Vibe picker state
  const [vibePickerCategory, setVibePickerCategory] = useState<NodeCategory | null>(null);
  const [vibePickerContext, setVibePickerContext] = useState<{
    mode: "palette" | "suggested";
    // For palette mode: the click position on canvas
    canvasPos?: { x: number; y: number };
    // For suggested mode: the parent node and child info
    parentId?: string;
    childTitle?: string;
    childDescription?: string;
    childCategory?: NodeCategory;
  } | null>(null);

  // Evaluate warnings whenever nodes change
  useEffect(() => {
    if (nodes.length > 0) {
      setActiveWarnings(evaluateWarnings(nodes));
    }
  }, [nodes]);

  // Auto-fit view when bloom completes
  useEffect(() => {
    if (phase === "ready" && nodes.length > 1) {
      const timer = setTimeout(() => {
        let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
        nodes.forEach(n => {
          minX = Math.min(minX, n.x - 180);
          maxX = Math.max(maxX, n.x + 180);
          minY = Math.min(minY, n.y - 120);
          maxY = Math.max(maxY, n.y + 120);
        });
        const graphW = maxX - minX + 100;
        const graphH = maxY - minY + 100;
        const vw = window.innerWidth;
        const vh = window.innerHeight;
        const fitScale = Math.min(vw / graphW, vh / graphH, 1);
        const s = Math.max(0.4, Math.min(0.85, fitScale));
        /*
         * Coordinate system:
         * Container CSS: left: calc(50vw - CX), top: calc(50vh - CY)
         * Transform: translate(pan.x, pan.y) scale(s) with transformOrigin "0 0"
         * Nodes at container position (CX + node.x, CY + node.y)
         *
         * Screen position of node:
         *   screenX = (50vw - CX) + pan.x + (CX + node.x) * s
         *           = 50vw - CX + pan.x + CX*s + node.x*s
         *           = 50vw + pan.x + CX*(s-1) + node.x*s
         *
         * To center graph at 50vw:
         *   0 = pan.x + CX*(s-1) + graphCenterX*s
         *   pan.x = -CX*(s-1) - graphCenterX*s
         */
        const graphCenterX = (minX + maxX) / 2;
        const graphCenterY = (minY + maxY) / 2;
        setPan({
          x: -CX * (s - 1) - graphCenterX * s,
          y: -CY * (s - 1) - graphCenterY * s,
        });
        setScale(s);
      }, 200);
      return () => clearTimeout(timer);
    }
  }, [phase]); // eslint-disable-line react-hooks/exhaustive-deps

  const applyClusteredLayout = useCallback((nodeList: GameNode[]): GameNode[] => {
    const positions = computeClusteredPositions(nodeList);
    return nodeList.map(n => {
      const pos = positions.get(n.id);
      return pos ? { ...n, x: pos.x, y: pos.y } : n;
    });
  }, []);

  useEffect(() => {
    if (templateId) {
      const preset = templateId === "racing"
        ? RACING_PRESET
        : templateId === "survival"
        ? SURVIVAL_PRESET
        : generateGenericPreset(templateId, TEMPLATE_NAMES[templateId] || "Game Recipe");
      setRecipeName(preset.title);
      const layoutNodes = applyClusteredLayout(preset.nodes);
      bloomInPreset({ ...preset, nodes: layoutNodes });
    } else if (sparkParam) {
      setPhase("spark");
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const bloomInPreset = (preset: { title: string; nodes: GameNode[]; connections: (Connection & { reasoning?: string })[] }) => {
    setPhase("blooming");
    setBloomedNodeIds(new Set());
    setDrawnConnectionIds(new Set());
    setNodes([]);
    setConnections([]);
    setProgressiveNodes(new Set());
    
    const sparkNode = preset.nodes.find(n => n.id === "spark");
    
    if (sparkNode) {
      setTimeout(() => {
        setNodes([sparkNode]);
        setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add("spark"); return s; });
        setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add("spark"); return s; });
      }, 100);
    }

    const level1 = preset.nodes.filter(n => n.parentId === "spark");
    level1.forEach((node, i) => {
      setTimeout(() => {
        setNodes(prev => [...prev, node]);
        setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(node.id); return s; });
        setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add(node.id); return s; });
      }, 500 + i * 250);
    });

    const level2 = preset.nodes.filter(n => n.parentId && n.parentId !== "spark");
    const l2Start = 500 + level1.length * 250 + 200;
    level2.forEach((node, i) => {
      setTimeout(() => {
        setNodes(prev => [...prev, node]);
        setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(node.id); return s; });
        setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add(node.id); return s; });
      }, l2Start + i * 200);
    });

    const l1Conns = preset.connections.filter(c => c.from === "spark");
    const l2Conns = preset.connections.filter(c => c.from !== "spark" && preset.nodes.find(n => n.id === c.to)?.parentId === c.from);
    const crossConns = preset.connections.filter(c => !l1Conns.includes(c) && !l2Conns.includes(c));
    
    const connStart = l2Start + level2.length * 200 + 100;
    [...l1Conns, ...l2Conns, ...crossConns].forEach((conn, i) => {
      setTimeout(() => {
        setConnections(prev => [...prev, conn]);
        setDrawnConnectionIds(prev => { const s = new Set(Array.from(prev)); s.add(`${conn.from}-${conn.to}`); return s; });
      }, connStart + i * 120);
    });

    const totalConns = l1Conns.length + l2Conns.length + crossConns.length;
    setTimeout(() => {
      setPhase("ready");
      // Auto-fit the view to show all nodes after bloom
      setTimeout(() => {
        setProgressiveNodes(new Set());
      }, 3000);
    }, connStart + totalConns * 120 + 300);
  };

  /* ─── Helper: convert LLM response node to GameNode ─── */
  const llmNodeToGameNode = (n: { id: string; category: string; title: string; description: string; vibe?: string; aiReason?: string; properties?: Array<{ key: string; value: string; aiReason: string }>; suggestedChildren?: Array<{ category: string; title: string; description: string }>; emotions?: Record<string, number> }, parentId?: string): GameNode => ({
    id: n.id,
    category: n.category as NodeCategory,
    title: n.title,
    description: n.description,
    x: 0,
    y: 0,
    children: [],
    parentId,
    emotions: (n.emotions || {}) as Partial<Record<import("@/lib/gameData").EmotionType, number>>,
    isExpanded: false,
    vibe: n.vibe,
    properties: n.properties?.map(p => ({
      key: p.key,
      value: p.value,
      controlType: "text" as const,
      aiReason: p.aiReason,
    })),
    suggestedChildren: n.suggestedChildren?.map(sc => ({
      category: sc.category as NodeCategory,
      title: sc.title,
      description: sc.description,
    })),
  });

  const handleSparkSubmit = async (text: string) => {
    const displayName = text.length > 40 ? text.slice(0, 40) + "..." : text;
    setRecipeName(displayName);
    setPhase("decomposing");

    try {
      const recipe = await generateRecipeMutation.mutateAsync({ idea: text });

      // Build the spark node from the recipe
      const sparkNode: GameNode = {
        id: "spark",
        category: "narrative",
        title: recipe.title,
        description: recipe.description,
        x: 0,
        y: 0,
        children: recipe.nodes.map(n => n.id),
        emotions: {},
        isExpanded: true,
      };

      // Convert LLM nodes to GameNodes
      const gameNodes: GameNode[] = recipe.nodes.map(n => llmNodeToGameNode(n, "spark"));
      const allNodes = [sparkNode, ...gameNodes];

      // Apply clustered layout
      const layoutNodes = applyClusteredLayout(allNodes);

      // Build connections with reasoning
      const gameConnections: (Connection & { reasoning?: string })[] = recipe.connections.map(c => ({
        from: c.from === "spark" ? "spark" : c.from,
        to: c.to,
        label: c.label,
        reasoning: `AI-generated connection between recipe elements`,
      }));

      // Add spark → child connections if not already present
      recipe.nodes.forEach(n => {
        if (!gameConnections.find(c => c.from === "spark" && c.to === n.id)) {
          gameConnections.push({
            from: "spark",
            to: n.id,
            label: CATEGORY_CONFIG[n.category as NodeCategory]?.label.toLowerCase() || "related",
            reasoning: n.aiReason || `Core element of the ${recipe.title} recipe`,
          });
        }
      });

      setRecipeName(recipe.title);
      setRecipeDescription(recipe.description);

      // Bloom the preset
      setPhase("blooming");
      setTimeout(() => {
        setBloomedNodeIds(new Set());
        setDrawnConnectionIds(new Set());
        setNodes([]);
        setConnections([]);
        bloomInPreset({
          title: recipe.title,
          nodes: layoutNodes,
          connections: gameConnections,
        });
      }, 300);
    } catch (err) {
      console.error("Recipe generation failed:", err);
      toast.error("Failed to generate recipe. Falling back to demo data.", { duration: 4000 });

      // Fallback to canned data
      setPhase("blooming");
      setTimeout(() => {
        const demoNodes = applyClusteredLayout(DEMO_NODES.map(n => ({ ...n, emotions: {} })));
        const preset = {
          title: displayName,
          nodes: demoNodes,
          connections: DEMO_CONNECTIONS.map(c => ({ ...c, reasoning: "Generated from your game concept" })),
        };
        setBloomedNodeIds(new Set());
        setDrawnConnectionIds(new Set());
        setNodes([]);
        setConnections([]);
        bloomInPreset(preset);
      }, 400);
    }
  };

  const handleConversationSubmit = () => {
    const input = conversationInput.trim().toLowerCase();
    if (!input) return;
    
    setAiMessages(prev => [...prev, { role: "user", text: conversationInput.trim() }]);
    setConversationInput("");
    setIsAiThinking(true);
    
    const matchKey = Object.keys(CANVAS_AI_RESPONSES).find(k => input.includes(k));
    
    setTimeout(() => {
      if (matchKey) {
        const response = CANVAS_AI_RESPONSES[matchKey];
        
        if (response.action === "add_node" && response.newNode) {
          const newNode = { ...response.newNode, id: `node-${Date.now()}` };
          const layoutNodes = [...nodes, newNode];
          const positions = computeClusteredPositions(layoutNodes);
          const pos = positions.get(newNode.id);
          if (pos) { newNode.x = pos.x; newNode.y = pos.y; }
          
          setNodes(prev => [...prev, newNode]);
          setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(newNode.id); return s; });
          setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add(newNode.id); return s; });
          
          if (response.newConnection) {
            const conn = { ...response.newConnection, to: newNode.id };
            setTimeout(() => {
              setConnections(prev => [...prev, conn]);
              setDrawnConnectionIds(prev => { const s = new Set(Array.from(prev)); s.add(`${conn.from}-${conn.to}`); return s; });
            }, 300);
          }
          
          if (newNode.parentId) {
            setNodes(prev => prev.map(n => 
              n.id === newNode.parentId ? { ...n, children: [...n.children, newNode.id] } : n
            ));
          }
        } else if (response.action === "update_nodes" && response.nodeUpdates) {
          response.nodeUpdates.forEach(update => {
            setNodes(prev => prev.map(n => 
              n.id === update.id ? { ...n, ...(update.title ? { title: update.title } : {}), ...(update.description ? { description: update.description } : {}) } : n
            ));
          });
          response.nodeUpdates.forEach(update => {
            setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add(update.id); return s; });
          });
          setTimeout(() => setProgressiveNodes(new Set()), 3000);
        }
        
        setAiMessages(prev => [...prev, { role: "ai", text: response.message }]);
      } else {
        setAiMessages(prev => [...prev, { role: "ai", text: `I can help with that! Try commands like "add a boss fight", "make it darker", or "add multiplayer" to see how I modify the recipe.` }]);
      }
      setIsAiThinking(false);
    }, 1200);
  };

  /* ─── Property change handler with ripple effects ─── */
  const handlePropertyChange = useCallback((nodeId: string, propertyKey: string, newValue: string | number | boolean) => {
    // Update the source property immediately
    setNodes(prev => prev.map(n => {
      if (n.id !== nodeId) return n;
      return {
        ...n,
        properties: n.properties?.map(p => 
          p.key === propertyKey ? { ...p, value: newValue } : p
        ),
      };
    }));

    // Compute ripple effects
    const ripples = computeRippleEffects(nodeId, propertyKey, newValue, nodes);
    
    if (ripples.length > 0) {
      // Show ripple shimmer on affected nodes
      const affectedNodeIds = new Set(ripples.map(r => r.targetNodeId));
      setRipplingNodes(affectedNodeIds);

      // Show toast about AI analyzing
      toast("AI analyzing connected nodes...", { icon: "🧠", duration: 1500 });

      // Apply ripple effects after a delay (simulating AI processing)
      setTimeout(() => {
        setNodes(prev => {
          let updated = [...prev];
          ripples.forEach(ripple => {
            updated = updated.map(n => {
              if (n.id !== ripple.targetNodeId) return n;
              return {
                ...n,
                properties: n.properties?.map(p =>
                  p.key === ripple.targetPropertyKey ? { ...p, value: ripple.newValue } : p
                ),
              };
            });
          });
          return updated;
        });

        // Show ripple result toasts
        ripples.forEach(ripple => {
          toast.success(ripple.explanation, { 
            icon: "✨",
            duration: 3000,
          });
        });

        // Clear ripple shimmer after a moment
        setTimeout(() => setRipplingNodes(new Set()), 800);
      }, 1500);
    }
  }, [nodes]);

  const getVisibleNodeIds = useCallback((): Set<string> => {
    const visible = new Set<string>();
    const queue = ["spark"];
    while (queue.length > 0) {
      const id = queue.shift()!;
      const node = nodes.find((n) => n.id === id);
      if (!node) continue;
      visible.add(id);
      if (id === "spark") {
        node.children.forEach((childId) => queue.push(childId));
      } else if (node.isExpanded) {
        node.children.forEach((childId) => queue.push(childId));
      }
    }
    return visible;
  }, [nodes]);

  const visibleIds = getVisibleNodeIds();

  // ===== Canvas interaction handlers =====

  const handleCanvasPointerDown = useCallback(
    (e: React.PointerEvent) => {
      if (e.button !== 0) return;
      const target = e.target as HTMLElement;
      if (target.closest("[data-node-card]") || target.closest("[data-ui-overlay]")) return;

      if (placementCategory && canvasRef.current) {
        const rect = canvasRef.current.getBoundingClientRect();
        const x = (e.clientX - rect.left - rect.width / 2 - pan.x) / scale;
        const y = (e.clientY - rect.top - rect.height / 2 - pan.y) / scale;
        
        // Show vibe picker before placing the node
        setVibePickerCategory(placementCategory);
        setVibePickerContext({ mode: "palette", canvasPos: { x, y } });
        setPlacementCategory(null);
        return;
      }

      setIsPanning(true);
      panStartRef.current = { x: e.clientX - pan.x, y: e.clientY - pan.y };
      panPointerId.current = e.pointerId;
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [pan.x, pan.y, scale, placementCategory]
  );

  const handleCanvasPointerMove = useCallback(
    (e: React.PointerEvent) => {
      if (!isPanning || e.pointerId !== panPointerId.current) return;
      setPan({ x: e.clientX - panStartRef.current.x, y: e.clientY - panStartRef.current.y });
    },
    [isPanning]
  );

  const handleCanvasPointerUp = useCallback(
    (e: React.PointerEvent) => {
      if (e.pointerId !== panPointerId.current) return;
      setIsPanning(false);
      panPointerId.current = null;
    },
    []
  );

  const handleWheel = useCallback(
    (e: React.WheelEvent) => {
      e.preventDefault();
      const delta = e.deltaY > 0 ? -0.08 : 0.08;
      setScale((prev) => {
        const newScale = Math.min(2, Math.max(0.3, prev + delta));
        const rect = canvasRef.current?.getBoundingClientRect();
        if (rect) {
          const cx = e.clientX - rect.left;
          const cy = e.clientY - rect.top;
          const scaleDiff = newScale - prev;
          setPan((p) => ({ x: p.x - cx * (scaleDiff / prev), y: p.y - cy * (scaleDiff / prev) }));
        }
        return newScale;
      });
    },
    [pan.x, pan.y]
  );

  // ===== Node interaction handlers =====

  const handleToggleExpand = (nodeId: string) => {
    const node = nodes.find(n => n.id === nodeId);
    if (!node) return;

    const isExpanding = !node.isExpanded;
    setNodes((prev) =>
      prev.map((n) => n.id === nodeId ? { ...n, isExpanded: !n.isExpanded } : n)
    );

    // On-demand child generation: when expanding a node that has no children yet
    // and we haven't already generated children for it
    if (isExpanding && node.children.length === 0 && !generatedChildrenFor.has(nodeId) && nodeId !== "spark") {
      setGeneratedChildrenFor(prev => { const s = new Set(Array.from(prev)); s.add(nodeId); return s; });

      // Find the spark node for game context
      const sparkNode = nodes.find(n => n.id === "spark");
      const gameTitle = sparkNode?.title || recipeName || "Untitled Game";
      const gameDescription = sparkNode?.description || recipeDescription || "";

      generateChildrenMutation.mutate({
        gameTitle,
        gameDescription,
        parentNode: {
          id: node.id,
          category: node.category,
          title: node.title,
          description: node.description,
          vibe: node.vibe,
        },
        existingNodeTitles: nodes.map(n => n.title),
      }, {
        onSuccess: (data) => {
          // Convert LLM children to GameNodes
          const newChildren: GameNode[] = data.children.map(c => {
            const childNode = llmNodeToGameNode(c, nodeId);
            // Ensure unique IDs
            childNode.id = `${nodeId}-${c.id}`;
            return childNode;
          });

          // Add children to the graph
          const updatedNodes = [...nodes, ...newChildren].map(n => {
            if (n.id === nodeId) {
              return { ...n, children: [...n.children, ...newChildren.map(c => c.id)], isExpanded: true };
            }
            return n;
          });

          // Recalculate layout
          const positions = computeClusteredPositions(updatedNodes);
          const layoutNodes = updatedNodes.map(n => {
            const pos = positions.get(n.id);
            return pos ? { ...n, x: pos.x, y: pos.y } : n;
          });

          setNodes(layoutNodes);

          // Bloom in the new children
          newChildren.forEach((child, i) => {
            setTimeout(() => {
              setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(child.id); return s; });
              setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add(child.id); return s; });
            }, i * 200);
          });

          // Add connections
          newChildren.forEach((child, i) => {
            setTimeout(() => {
              const conn = { from: nodeId, to: child.id, label: child.category, reasoning: `AI-generated child of ${node.title}` };
              setConnections(prev => [...prev, conn]);
              setDrawnConnectionIds(prev => { const s = new Set(Array.from(prev)); s.add(`${conn.from}-${conn.to}`); return s; });
            }, newChildren.length * 200 + i * 120);
          });

          // Clear progressive state
          setTimeout(() => setProgressiveNodes(new Set()), newChildren.length * 200 + 2000);

          toast.success(`Generated ${newChildren.length} sub-nodes for ${node.title}`, { duration: 3000 });
        },
        onError: (err) => {
          console.error("Child generation failed:", err);
          toast.error(`Failed to generate children for ${node.title}`, { duration: 3000 });
        },
      });
    }
  };

  const handleAddChild = (parentId: string, category: NodeCategory, title: string, description: string) => {
    // Show vibe picker for suggested children
    setVibePickerCategory(category);
    setVibePickerContext({
      mode: "suggested",
      parentId,
      childTitle: title,
      childDescription: description,
      childCategory: category,
    });
  };

  // Direct add child without vibe (used by vibeSkip fallback)
  const handleAddChildDirect = (parentId: string, category: NodeCategory, title: string, description: string) => {
    const parent = nodes.find((n) => n.id === parentId);
    if (!parent) return;

    const newId = `node-${Date.now()}`;
    const tempNodes = [...nodes, { id: newId, category, title, description, x: 0, y: 0, children: [], parentId, emotions: {}, isExpanded: false } as GameNode];
    const positions = computeClusteredPositions(tempNodes);
    const pos = positions.get(newId) || { x: parent.x + 180, y: parent.y + 80 };

    const newNode: GameNode = {
      id: newId, category, title, description,
      x: pos.x, y: pos.y,
      children: [], parentId, emotions: {}, isExpanded: false,
    };

    setNodes((prev) => [
      ...prev.map((n) =>
        n.id === parentId
          ? { ...n, children: [...n.children, newId], isExpanded: true, suggestedChildren: n.suggestedChildren?.filter((sc) => sc.title !== title) }
          : n
      ),
      newNode,
    ]);

    setTimeout(() => {
      setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(newId); return s; });
      setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add(newId); return s; });
    }, 50);

    const connId = `${parentId}-${newId}`;
    setConnections((prev) => [...prev, { from: parentId, to: newId, reasoning: `Added "${title}" to expand on ${parent.title}` }]);
    setTimeout(() => {
      setDrawnConnectionIds(prev => { const s = new Set(Array.from(prev)); s.add(connId); return s; });
    }, 100);

    toast.success(`Added "${title}" to the recipe`, { icon: CATEGORY_CONFIG[category].icon });
  };

  const handleDragNode = useCallback(
    (nodeId: string, dx: number, dy: number) => {
      setNodes((prev) => prev.map((n) => n.id === nodeId ? { ...n, x: n.x + dx, y: n.y + dy } : n));
    },
    []
  );

  const handleUpdateNode = useCallback(
    (nodeId: string, updates: { title?: string; description?: string }) => {
      setNodes((prev) => prev.map((n) => n.id === nodeId ? { ...n, ...updates } : n));
    },
    []
  );

  const handleDragPiece = (category: NodeCategory) => {
    setPlacementCategory(category);
    toast(`Click anywhere on the canvas to place a ${CATEGORY_CONFIG[category].label} node`, {
      icon: CATEGORY_CONFIG[category].icon, duration: 3000,
    });
  };

  // Apply vibe to a newly created node
  const applyVibeToNode = (node: GameNode, vibe: VibeOption): GameNode => {
    const catLabel = CATEGORY_CONFIG[node.category].label.toLowerCase();
    const description = vibe.nodeOverrides.descriptionTemplate.replace(
      `{${catLabel}}`, node.title.toLowerCase()
    ).replace(/\{\w+\}/, node.title.toLowerCase());
    const vibeProperties = Object.entries(vibe.nodeOverrides.propertyAdjustments || {}).map(
      ([key, value]) => ({
        key,
        value,
        controlType: "text" as const,
        aiReason: `Set by "${vibe.label}" vibe — ${vibe.description}`,
      })
    );
    return {
      ...node,
      description,
      vibe: `${vibe.emoji} ${vibe.label}`,
      properties: [...(node.properties || []), ...vibeProperties],
    };
  };

  const handleVibeSelect = (vibe: VibeOption) => {
    if (!vibePickerContext || !vibePickerCategory) return;

    if (vibePickerContext.mode === "palette" && vibePickerContext.canvasPos) {
      const config = CATEGORY_CONFIG[vibePickerCategory];
      const newId = `node-${Date.now()}`;
      let newNode: GameNode = {
        id: newId,
        category: vibePickerCategory,
        title: `New ${config.label}`,
        description: `A new ${config.label.toLowerCase()} node.`,
        x: vibePickerContext.canvasPos.x,
        y: vibePickerContext.canvasPos.y,
        children: [],
        emotions: {},
        isExpanded: false,
      };
      newNode = applyVibeToNode(newNode, vibe);

      setNodes(prev => [...prev, newNode]);
      setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(newId); return s; });
      toast.success(`Placed ${config.label} with "${vibe.label}" vibe`, { icon: vibe.emoji });
    } else if (vibePickerContext.mode === "suggested" && vibePickerContext.parentId) {
      const parent = nodes.find(n => n.id === vibePickerContext.parentId);
      if (!parent) return;
      const cat = vibePickerContext.childCategory || vibePickerCategory;
      const newId = `node-${Date.now()}`;
      const tempNodes = [...nodes, { id: newId, category: cat, title: vibePickerContext.childTitle || "", description: vibePickerContext.childDescription || "", x: 0, y: 0, children: [], parentId: vibePickerContext.parentId, emotions: {}, isExpanded: false } as GameNode];
      const positions = computeClusteredPositions(tempNodes);
      const pos = positions.get(newId) || { x: parent.x + 180, y: parent.y + 80 };

      let newNode: GameNode = {
        id: newId,
        category: cat,
        title: vibePickerContext.childTitle || `New ${CATEGORY_CONFIG[cat].label}`,
        description: vibePickerContext.childDescription || "",
        x: pos.x,
        y: pos.y,
        children: [],
        parentId: vibePickerContext.parentId,
        emotions: {},
        isExpanded: false,
      };
      newNode = applyVibeToNode(newNode, vibe);

      setNodes(prev => [
        ...prev.map(n =>
          n.id === vibePickerContext.parentId
            ? { ...n, children: [...n.children, newId], isExpanded: true, suggestedChildren: n.suggestedChildren?.filter(sc => sc.title !== vibePickerContext.childTitle) }
            : n
        ),
        newNode,
      ]);
      setTimeout(() => {
        setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(newId); return s; });
        setProgressiveNodes(prev => { const s = new Set(Array.from(prev)); s.add(newId); return s; });
      }, 50);
      setConnections(prev => [...prev, { from: vibePickerContext.parentId!, to: newId, reasoning: `Added "${newNode.title}" with ${vibe.label} vibe` }]);
      setTimeout(() => {
        setDrawnConnectionIds(prev => { const s = new Set(Array.from(prev)); s.add(`${vibePickerContext.parentId}-${newId}`); return s; });
      }, 100);
      toast.success(`Added "${newNode.title}" with ${vibe.label} vibe`, { icon: vibe.emoji });
    }

    setVibePickerCategory(null);
    setVibePickerContext(null);
  };

  const handleVibeSkip = () => {
    if (!vibePickerContext || !vibePickerCategory) return;

    if (vibePickerContext.mode === "palette" && vibePickerContext.canvasPos) {
      const config = CATEGORY_CONFIG[vibePickerCategory];
      const newId = `node-${Date.now()}`;
      const newNode: GameNode = {
        id: newId,
        category: vibePickerCategory,
        title: `New ${config.label}`,
        description: `A new ${config.label.toLowerCase()} node. Click to edit.`,
        x: vibePickerContext.canvasPos.x,
        y: vibePickerContext.canvasPos.y,
        children: [],
        emotions: {},
        isExpanded: false,
      };
      setNodes(prev => [...prev, newNode]);
      setBloomedNodeIds(prev => { const s = new Set(Array.from(prev)); s.add(newId); return s; });
      toast.success(`Placed new ${config.label} node`, { icon: config.icon });
    } else if (vibePickerContext.mode === "suggested" && vibePickerContext.parentId) {
      handleAddChildDirect(
        vibePickerContext.parentId,
        vibePickerContext.childCategory || vibePickerCategory,
        vibePickerContext.childTitle || `New ${CATEGORY_CONFIG[vibePickerCategory].label}`,
        vibePickerContext.childDescription || ""
      );
    }

    setVibePickerCategory(null);
    setVibePickerContext(null);
  };

  const resetView = useCallback(() => {
    if (nodes.length === 0) { setScale(0.65); setPan({ x: 0, y: 0 }); return; }
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    nodes.forEach(n => {
      minX = Math.min(minX, n.x - 180);
      maxX = Math.max(maxX, n.x + 180);
      minY = Math.min(minY, n.y - 120);
      maxY = Math.max(maxY, n.y + 120);
    });
    const graphW = maxX - minX + 100;
    const graphH = maxY - minY + 100;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const fitScale = Math.min(vw / graphW, vh / graphH, 1);
    const clampedScale = Math.max(0.4, Math.min(0.85, fitScale));
    const graphCenterX = (minX + maxX) / 2;
    const graphCenterY = (minY + maxY) / 2;
    setPan({
      x: -CX * (clampedScale - 1) - graphCenterX * clampedScale,
      y: -CY * (clampedScale - 1) - graphCenterY * clampedScale,
    });
    setScale(clampedScale);
  }, [nodes]);

  const getNodePos = (nodeId: string) => {
    const node = nodes.find((n) => n.id === nodeId);
    if (!node) return null;
    return { x: node.x + CX, y: node.y + CY };
  };

  const compiledPrompt = compileToPrompt(nodes);

  const dotGridStyle = useMemo(() => ({
    backgroundImage: `radial-gradient(circle, oklch(0.78 0.01 260) 1px, transparent 1px)`,
    backgroundSize: `${24 * scale}px ${24 * scale}px`,
    backgroundPosition: `${pan.x}px ${pan.y}px`,
  }), [scale, pan.x, pan.y]);

  const canvasCursor = placementCategory ? "crosshair" : isPanning ? "grabbing" : phase === "spark" || phase === "decomposing" ? "default" : "grab";

  const clusterLabels = useMemo(() => {
    if (nodes.length < 2) return [];
    const categories = new Map<NodeCategory, { x: number; y: number; count: number }>();
    nodes.filter(n => n.id !== "spark").forEach(n => {
      const existing = categories.get(n.category);
      if (existing) {
        existing.x += n.x;
        existing.y += n.y;
        existing.count++;
      } else {
        categories.set(n.category, { x: n.x, y: n.y, count: 1 });
      }
    });
    return Array.from(categories.entries()).map(([cat, data]) => ({
      category: cat,
      x: data.x / data.count + CX,
      y: data.y / data.count + CY - 90,
      label: CATEGORY_CONFIG[cat].label,
      icon: CATEGORY_CONFIG[cat].icon,
      color: CATEGORY_CONFIG[cat].color,
    }));
  }, [nodes]);

  return (
    <div className="h-screen w-screen overflow-hidden relative bg-background">
      {/* Dot grid background — canvas view only */}
      {activeView === "canvas" && (
        <div className="absolute inset-0 z-0 opacity-40" style={dotGridStyle} />
      )}

      {/* Scene View — rendered beneath the header overlay */}
      {activeView === "scene" && (
        <div className="absolute inset-0 z-10">
          <SceneView />
        </div>
      )}

      {/* Canvas */}
      <div
        ref={canvasRef}
        className="absolute inset-0 z-10"
        style={{ touchAction: activeView === "canvas" ? "none" : "auto", cursor: activeView === "canvas" ? canvasCursor : "default", display: activeView === "canvas" ? undefined : "none" }}
        onPointerDown={handleCanvasPointerDown}
        onPointerMove={handleCanvasPointerMove}
        onPointerUp={handleCanvasPointerUp}
        onPointerCancel={handleCanvasPointerUp}
        onWheel={handleWheel}
      >
        <div
          className="absolute"
          style={{
            transform: `translate(${pan.x}px, ${pan.y}px) scale(${scale})`,
            transformOrigin: "0 0",
            width: CX * 2, height: CY * 2,
            left: `calc(50% - ${CX}px)`, top: `calc(50% - ${CY}px)`,
          }}
        >
          {/* Cluster background halos */}
          {phase === "ready" && clusterLabels.map(cl => (
            <motion.div
              key={`halo-${cl.category}`}
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.6, delay: 0.2 }}
              className="absolute rounded-[32px] pointer-events-none"
              style={{
                left: cl.x - 20,
                top: cl.y + 20,
                width: 360,
                height: 320,
                transform: "translate(-50%, -30%)",
                background: `radial-gradient(ellipse at center, ${cl.color}06, transparent 70%)`,
                border: `1px solid ${cl.color}08`,
              }}
            />
          ))}

          {/* Cluster labels */}
          {phase === "ready" && clusterLabels.map(cl => (
            <motion.div
              key={`label-${cl.category}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.5 }}
              className="absolute pointer-events-none flex items-center gap-1.5"
              style={{ left: cl.x, top: cl.y, transform: "translate(-50%, 0)" }}
            >
              <span className="text-[10px]">{cl.icon}</span>
              <span className="text-[9px] font-bold uppercase tracking-wider" style={{ color: `${cl.color}90` }}>
                {cl.label}
              </span>
            </motion.div>
          ))}

          {/* SVG Connections — clean minimal style */}
          <svg
            className="absolute inset-0 pointer-events-none"
            width={CX * 2} height={CY * 2}
            style={{ overflow: "visible" }}
          >
            {connections.map((conn) => {
              const from = getNodePos(conn.from);
              const to = getNodePos(conn.to);
              if (!from || !to) return null;
              if (!visibleIds.has(conn.from) || !visibleIds.has(conn.to)) return null;

              const midX = (from.x + to.x) / 2;
              const midY = (from.y + to.y) / 2;
              const dx = to.x - from.x;
              const dy = to.y - from.y;
              const curveFactor = 0.15;
              const cx = midX - dy * curveFactor;
              const cy = midY + dx * curveFactor;
              const pathD = `M ${from.x} ${from.y} Q ${cx} ${cy} ${to.x} ${to.y}`;
              const connKey = `${conn.from}-${conn.to}`;
              const isHovered = hoveredConnection === connKey;
              // Highlight connections to rippling nodes
              const isRippleConn = ripplingNodes.has(conn.from) || ripplingNodes.has(conn.to);

              return (
                <g key={connKey}>
                  <path
                    d={pathD}
                    fill="none"
                    stroke="transparent"
                    strokeWidth={14}
                    style={{ pointerEvents: "stroke", cursor: "pointer" }}
                    onMouseEnter={() => setHoveredConnection(connKey)}
                    onMouseLeave={() => setHoveredConnection(null)}
                  />
                  <motion.path
                    initial={{ pathLength: 0, opacity: 0 }}
                    animate={{ 
                      pathLength: 1, 
                      opacity: isHovered ? 0.6 : isRippleConn ? 0.5 : 0.25,
                    }}
                    transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
                    d={pathD}
                    fill="none"
                    stroke={isHovered ? "oklch(0.55 0.05 260)" : isRippleConn ? "oklch(0.55 0.15 260)" : "oklch(0.70 0.02 260)"}
                    strokeWidth={isHovered ? 2 : isRippleConn ? 1.8 : 1.2}
                    strokeLinecap="round"
                    strokeDasharray={isRippleConn ? "4 4" : "none"}
                  />
                  <motion.circle
                    initial={{ opacity: 0 }}
                    animate={{ opacity: isHovered ? 0.5 : 0.2 }}
                    cx={from.x} cy={from.y} r={2.5}
                    fill="oklch(0.70 0.02 260)"
                  />
                  <motion.circle
                    initial={{ opacity: 0 }}
                    animate={{ opacity: isHovered ? 0.5 : 0.2 }}
                    cx={to.x} cy={to.y} r={2.5}
                    fill="oklch(0.70 0.02 260)"
                  />
                  {isHovered && conn.reasoning && (
                    <foreignObject x={midX - 130} y={midY - 40} width={260} height={70}>
                      <motion.div
                        initial={{ opacity: 0, y: 4 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.15 }}
                        className="bg-gray-900/95 text-white text-[10px] leading-relaxed px-3 py-2 rounded-lg shadow-xl backdrop-blur-sm flex items-start gap-1.5"
                      >
                        <Brain className="w-3 h-3 text-blue-400 shrink-0 mt-0.5" />
                        <span>{conn.reasoning}</span>
                      </motion.div>
                    </foreignObject>
                  )}
                </g>
              );
            })}
          </svg>

          {/* Node Cards + Spark Input */}
          <div className="absolute" style={{ left: CX, top: CY }}>
            {(phase === "spark" || phase === "decomposing") && (
              <motion.div
                key="spark-input"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                style={{ pointerEvents: phase === "decomposing" ? "none" : "auto" }}
              >
                <SparkInput onSubmit={handleSparkSubmit} isGenerating={phase === "decomposing"} />
              </motion.div>
            )}

            {nodes.map((node) => (
              <GameNodeCard
                key={node.id}
                node={node}
                isSelected={selectedNodeId === node.id}
                isVisible={visibleIds.has(node.id)}
                onSelect={setSelectedNodeId}
                onToggleExpand={handleToggleExpand}
                onAddChild={handleAddChild}
                onDragNode={handleDragNode}
                onUpdateNode={handleUpdateNode}
                onPropertyChange={handlePropertyChange}
                scale={scale}
                isRippling={ripplingNodes.has(node.id)}
                warnings={activeWarnings}
              />
            ))}
          </div>
        </div>
      </div>

      {/* ===== FLOATING UI OVERLAYS ===== */}

      {/* Placement mode indicator */}
      <AnimatePresence>
        {placementCategory && (
          <motion.div
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            className="absolute top-16 left-1/2 -translate-x-1/2 z-40 pointer-events-auto"
          >
            <div className="floating-panel flex items-center gap-2 px-4 py-2">
              <span className="text-sm">{CATEGORY_CONFIG[placementCategory].icon}</span>
              <span className="text-sm font-medium">Click to place {CATEGORY_CONFIG[placementCategory].label}</span>
              <button
                onClick={() => setPlacementCategory(null)}
                className="ml-2 text-xs text-muted-foreground hover:text-foreground px-2 py-0.5 rounded-md hover:bg-muted transition-colors"
              >
                Cancel
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top navigation bar */}
      <div data-ui-overlay className={`absolute top-0 left-0 right-0 z-30 flex items-center justify-between px-4 py-3 pointer-events-none transition-all duration-300 ${activeView === "scene" ? "bg-white/90 backdrop-blur-sm border-b border-border/40 shadow-sm" : ""}`}>
        <div className="flex items-center gap-2 pointer-events-auto">
          <button onClick={() => navigate("/")} className="flex items-center gap-1 px-2 py-1.5 rounded-lg hover:bg-white/80 transition-all text-muted-foreground hover:text-foreground">
            <ChevronLeft className="w-4 h-4" />
          </button>
          <div className="h-5 w-px bg-border/40" />
          <button className="flex items-center gap-2 px-2 py-1 rounded-lg hover:bg-white/60 transition-all">
            <div className="w-6 h-6 rounded-md bg-primary flex items-center justify-center">
              <Sparkles className="w-3 h-3 text-primary-foreground" />
            </div>
            <span className="text-sm font-semibold text-foreground">GenStudio</span>
          </button>
          {(phase !== "spark") && recipeName && (
            <motion.div initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex items-center gap-3">
              <div className="h-5 w-px bg-border/60" />
              <span className="text-sm text-foreground font-medium">{recipeName}</span>
            </motion.div>
          )}
        </div>

        {phase !== "spark" && phase !== "decomposing" && (
          <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.3 }} className="flex items-center gap-1 pointer-events-auto">
            <button
              onClick={() => setActiveView("scene")}
              className={`px-3 py-1.5 text-sm font-medium transition-colors rounded-lg ${
                activeView === "scene"
                  ? "font-semibold text-foreground bg-white/70 shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/50"
              }`}
            >
              Scene
            </button>
            <button
              onClick={() => setActiveView("canvas")}
              className={`px-3 py-1.5 text-sm font-medium transition-colors rounded-lg ${
                activeView === "canvas"
                  ? "font-semibold text-foreground bg-white/70 shadow-sm"
                  : "text-muted-foreground hover:text-foreground hover:bg-white/50"
              }`}
            >
              Game Plan
            </button>
          </motion.div>
        )}

        <div className="flex items-center gap-2 pointer-events-auto">
          {phase !== "spark" && phase !== "decomposing" && (
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.5 }} className="flex items-center gap-2">
              <div className="flex items-center gap-0.5">
                <button onClick={() => toast("Undo coming soon")} className="p-1.5 rounded-lg hover:bg-white/60 transition-colors">
                  <Undo2 className="w-4 h-4 text-muted-foreground" />
                </button>
                <button onClick={() => toast("Redo coming soon")} className="p-1.5 rounded-lg hover:bg-white/60 transition-colors">
                  <Redo2 className="w-4 h-4 text-muted-foreground" />
                </button>
              </div>
              <div className="flex items-center gap-0.5 px-1.5 py-1 rounded-lg bg-white/70 shadow-sm border border-border/30">
                <button onClick={() => setScale((s) => Math.max(0.3, s - 0.1))} className="p-1 rounded hover:bg-muted/60 transition-colors">
                  <ZoomOut className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
                <span className="text-[10px] font-medium text-muted-foreground w-8 text-center">{Math.round(scale * 100)}%</span>
                <button onClick={() => setScale((s) => Math.min(2, s + 0.1))} className="p-1 rounded hover:bg-muted/60 transition-colors">
                  <ZoomIn className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
                <div className="w-px h-3.5 bg-border/60 mx-0.5" />
                <button onClick={resetView} className="p-1 rounded hover:bg-muted/60 transition-colors">
                  <Maximize2 className="w-3.5 h-3.5 text-muted-foreground" />
                </button>
              </div>
              <button onClick={() => toast("Share link copied!", { icon: "🔗" })} className="px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors">Share</button>
              <button onClick={() => setShowCompiled(true)} className="flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-primary text-primary-foreground text-sm font-semibold hover:bg-primary/90 transition-all shadow-sm">
                <Rocket className="w-3.5 h-3.5" />
                Publish
              </button>
            </motion.div>
          )}
        </div>
      </div>

      {/* Bottom toolbar — Node Palette */}
      <AnimatePresence>
        {phase !== "spark" && phase !== "decomposing" && activeView === "canvas" && (
          <div data-ui-overlay className="z-30 pointer-events-none">
            <NodePalette onDragPiece={handleDragPiece} />
          </div>
        )}
      </AnimatePresence>

      {/* Conversational AI bar */}
      <AnimatePresence>
        {phase === "ready" && (
          <motion.div
            data-ui-overlay
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ delay: 0.5, duration: 0.4 }}
            className="absolute right-4 bottom-4 z-30 pointer-events-auto"
          >
            {showConversation ? (
              <motion.div
                initial={{ opacity: 0, scale: 0.95, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                className="floating-panel w-[340px] overflow-hidden"
              >
                <div className="flex items-center justify-between px-3 py-2 border-b border-border/40">
                  <div className="flex items-center gap-2">
                    <Brain className="w-3.5 h-3.5 text-primary" />
                    <span className="text-xs font-semibold">Recipe AI</span>
                  </div>
                  <button onClick={() => setShowConversation(false)} className="text-[10px] text-muted-foreground hover:text-foreground transition-colors">
                    Close
                  </button>
                </div>
                <div className="max-h-[240px] overflow-auto p-3 space-y-2">
                  {aiMessages.length === 0 && (
                    <div className="text-[11px] text-muted-foreground text-center py-4">
                      Try: "add a boss fight", "make it darker", or "add multiplayer"
                    </div>
                  )}
                  {aiMessages.map((msg, i) => (
                    <div key={i} className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}>
                      <div className={`text-[11px] leading-relaxed px-3 py-1.5 rounded-xl max-w-[85%] ${
                        msg.role === "user" 
                          ? "bg-primary text-primary-foreground" 
                          : "bg-muted text-foreground"
                      }`}>
                        {msg.role === "ai" && <Brain className="w-2.5 h-2.5 inline-block mr-1 -mt-0.5 opacity-60" />}
                        {msg.text}
                      </div>
                    </div>
                  ))}
                  {isAiThinking && (
                    <div className="flex justify-start">
                      <div className="bg-muted text-foreground text-[11px] px-3 py-1.5 rounded-xl flex items-center gap-1.5">
                        <motion.div animate={{ opacity: [0.3, 1, 0.3] }} transition={{ duration: 1.2, repeat: Infinity }}>
                          <Brain className="w-2.5 h-2.5 text-primary" />
                        </motion.div>
                        Thinking...
                      </div>
                    </div>
                  )}
                </div>
                <div className="flex items-center gap-2 px-3 py-2 border-t border-border/40">
                  <input
                    type="text"
                    value={conversationInput}
                    onChange={(e) => setConversationInput(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter") handleConversationSubmit(); }}
                    placeholder="Tell AI what to change..."
                    className="flex-1 text-[11px] bg-transparent outline-none placeholder:text-muted-foreground/50"
                  />
                  <button
                    onClick={handleConversationSubmit}
                    disabled={!conversationInput.trim() || isAiThinking}
                    className="p-1.5 rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors disabled:opacity-30"
                  >
                    <Send className="w-3 h-3" />
                  </button>
                </div>
              </motion.div>
            ) : (
              <button
                onClick={() => setShowConversation(true)}
                className="floating-panel flex items-center gap-2 px-3 py-2 hover:shadow-lg transition-all group"
              >
                <MessageSquare className="w-4 h-4 text-primary group-hover:scale-110 transition-transform" />
                <span className="text-xs font-medium text-foreground">Ask AI</span>
              </button>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Vibe Picker Modal */}
      {vibePickerCategory && vibePickerContext && (
        <VibePicker
          category={vibePickerCategory}
          onSelect={handleVibeSelect}
          onSkip={handleVibeSkip}
          onClose={() => { setVibePickerCategory(null); setVibePickerContext(null); }}
        />
      )}

      {/* Compiled Prompt Panel */}
      <AnimatePresence>
        {showCompiled && (
          <CompiledPrompt prompt={compiledPrompt} onClose={() => setShowCompiled(false)} />
        )}
      </AnimatePresence>

      {/* Agent Exchange indicator */}
      {phase !== "spark" && phase !== "decomposing" && (
        <motion.div data-ui-overlay initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1 }} className="absolute left-4 bottom-4 z-20 pointer-events-none">
          <div className="text-[10px] text-muted-foreground/70 uppercase tracking-wider font-medium">Agent Exchange</div>
          <div className="flex items-center gap-1.5 mt-0.5">
            <div className={`w-1.5 h-1.5 rounded-full ${ripplingNodes.size > 0 ? "bg-blue-500 animate-pulse" : "bg-green-500"}`} />
            <span className="text-[11px] text-muted-foreground">
              {ripplingNodes.size > 0 ? "Analyzing..." : "Idle"}
            </span>
          </div>
          <div className="text-[10px] text-muted-foreground/50 mt-0.5">
            {nodes.length} nodes &middot; {connections.length} connections
            {activeWarnings.length > 0 && (
              <span className="text-amber-500 ml-1">&middot; {activeWarnings.length} warning{activeWarnings.length !== 1 ? "s" : ""}</span>
            )}
          </div>
        </motion.div>
      )}

      {/* Empty state hint */}
      {phase === "spark" && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 1.5 }} className="absolute bottom-8 left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <div className="text-[11px] text-muted-foreground/50 text-center">
            Describe your game idea above, or go back to pick a template
          </div>
        </motion.div>
      )}
    </div>
  );
}
