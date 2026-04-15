/*
  GenStudio Recipe Builder — Landing Page (Final)
  
  Layout B: Tall Netflix-style grid with bottom floating spark bar.
  Clean white background, no option switcher.
  
  DESIGN: GenStudio aesthetic — white bg, floating panels, Meta blue accents,
  system font, 12px radius, subtle shadows.
*/

import { useLocation } from "wouter";
import { motion } from "framer-motion";
import {
  Compass,
  Layers,
  Trophy,
  Mountain,
  Crosshair,
  Ghost,
  Puzzle,
  Sword,
  ChevronRight,
  Plus,
} from "lucide-react";

/* ─── Template data ─── */
const TEMPLATES = [
  {
    id: "racing",
    name: "Kart Racing",
    genre: "Racing",
    description: "Colorful kart racing with power-ups, track hazards, and split-screen multiplayer. Includes vehicle physics, item system, and AI opponents.",
    nodeCount: 14,
    imageUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/template-racing-7qbWt5QigX4qKZvBF7LqRd.webp",
    icon: <Trophy className="w-3.5 h-3.5" />,
    accentColor: "#d97706",
  },
  {
    id: "obby",
    name: "Obstacle Course",
    genre: "Obby",
    description: "Sky-high platforming with checkpoints, spinning obstacles, and bouncy pads. Progressive difficulty with leaderboards and cosmetic rewards.",
    nodeCount: 11,
    imageUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/template-obby-gcpkLvBZus2bGZpSJdDaSc.webp",
    icon: <Mountain className="w-3.5 h-3.5" />,
    accentColor: "#ec4899",
  },
  {
    id: "shooter",
    name: "Arena Shooter",
    genre: "Shooter",
    description: "Fast-paced sci-fi arena combat with energy weapons, shield mechanics, and team-based objectives. Includes loadout system and ranked play.",
    nodeCount: 16,
    imageUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/template-shooter-9WeyrBRZsart9v8TiB5v7q.webp",
    icon: <Crosshair className="w-3.5 h-3.5" />,
    accentColor: "#0d9488",
  },
  {
    id: "survival",
    name: "Survival Horror",
    genre: "Survival",
    description: "Dark atmospheric survival with resource scarcity, crafting, and lurking threats. Tension-driven gameplay with safe zones and exploration.",
    nodeCount: 13,
    imageUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/template-survival-K5pC8rdDbYN8DLEa5moJEN.webp",
    icon: <Ghost className="w-3.5 h-3.5" />,
    accentColor: "#7c3aed",
  },
  {
    id: "puzzle",
    name: "Puzzle Platformer",
    genre: "Puzzle",
    description: "Cerebral challenges with physics-based contraptions, environmental puzzles, and satisfying chain reactions. Gentle difficulty curve.",
    nodeCount: 10,
    imageUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/template-puzzle-gBVAkoW2Jsvsf8J3JWz78Z.webp",
    icon: <Puzzle className="w-3.5 h-3.5" />,
    accentColor: "#2563eb",
  },
  {
    id: "rpg",
    name: "Action RPG",
    genre: "RPG",
    description: "Story-driven adventure with character progression, skill trees, loot drops, and boss encounters. Includes dialogue system and quest chains.",
    nodeCount: 18,
    imageUrl: "https://d2xsxph8kpxj0f.cloudfront.net/310519663323302176/fw6Gq36NAuP3nrkDgqdUUR/bear-hero_b3884f19.png",
    icon: <Sword className="w-3.5 h-3.5" />,
    accentColor: "#dc2626",
  },
];

export default function Home() {
  const [, navigate] = useLocation();

  const handleTemplateClick = (templateId: string) => {
    navigate("/build?template=" + templateId);
  };

  return (
    <div className="min-h-screen flex flex-col bg-background">
      {/* ─── Header ─── */}
      <header className="relative z-20 flex items-center justify-between px-6 py-3.5 border-b border-border/60">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shadow-sm">
            <Compass className="w-4 h-4 text-primary-foreground" />
          </div>
          <span className="font-semibold text-[15px] text-foreground tracking-tight">GenStudio</span>
          <span className="text-[11px] text-muted-foreground ml-0.5 px-2 py-0.5 rounded-md bg-muted/60 border border-border/50 font-medium">
            Recipe Builder
          </span>
        </div>
        <div className="flex items-center gap-5">
          <button className="text-[13px] text-muted-foreground hover:text-foreground transition-colors font-medium">
            My Games
          </button>
          <button className="text-[13px] text-muted-foreground hover:text-foreground transition-colors font-medium">
            Docs
          </button>
        </div>
      </header>

      {/* ─── Main Content ─── */}
      <main className="relative z-10 flex-1 overflow-y-auto px-6 lg:px-10 pt-8 pb-10">
        <div className="max-w-6xl mx-auto">
          {/* Section heading */}
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
            className="mb-8"
          >
            <h1 className="text-[28px] font-bold text-foreground tracking-tight mb-1.5">
              Start building
            </h1>
            <p className="text-[15px] text-muted-foreground leading-relaxed">
              Pick a template to jumpstart your game recipe, or describe your own idea below.
            </p>
          </motion.div>

          {/* ─── Template Grid (Layout B: Tall) ─── */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {/* ─── Start from Scratch card ─── */}
            <motion.button
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4 }}
              onClick={() => navigate("/build")}
              className="group relative h-80 rounded-2xl overflow-hidden border-2 border-dashed border-border/70 hover:border-primary/40 transition-all duration-300 hover:shadow-xl hover:-translate-y-1.5 bg-gradient-to-br from-muted/30 via-background to-muted/20 cursor-pointer focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
            >
              {/* Subtle dot grid background */}
              <div className="absolute inset-0 opacity-[0.04]" style={{ backgroundImage: 'radial-gradient(circle, currentColor 1px, transparent 1px)', backgroundSize: '20px 20px' }} />
              
              {/* Content */}
              <div className="relative h-full flex flex-col items-center justify-center px-6 text-center">
                <div className="w-12 h-12 rounded-2xl bg-primary/8 border border-primary/15 flex items-center justify-center mb-4 group-hover:bg-primary/12 group-hover:scale-110 transition-all duration-300">
                  <Plus className="w-5 h-5 text-primary/60 group-hover:text-primary transition-colors" />
                </div>
                <h3 className="text-[16px] font-semibold text-foreground mb-1.5 tracking-tight">
                  Start from scratch
                </h3>
                <p className="text-[12px] text-muted-foreground leading-relaxed max-w-[200px]">
                  Describe your game idea and watch it bloom into a recipe
                </p>
                
                {/* Hover CTA */}
                <div className="flex items-center gap-1 mt-4 text-[11px] font-medium text-transparent group-hover:text-primary/70 transition-all duration-300 translate-y-1 group-hover:translate-y-0">
                  Open canvas
                  <ChevronRight className="w-3 h-3" />
                </div>
              </div>
            </motion.button>

            {TEMPLATES.map((template, i) => (
              <motion.button
                key={template.id}
                initial={{ opacity: 0, y: 16 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.4, delay: (i + 1) * 0.06 }}
                onClick={() => handleTemplateClick(template.id)}
                className="group text-left rounded-2xl overflow-hidden transition-all duration-300 hover:shadow-2xl hover:-translate-y-1.5 relative h-80 focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                {/* Image */}
                <img
                  src={template.imageUrl}
                  alt={template.name}
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 group-hover:scale-[1.06]"
                />
                
                {/* Gradient overlay */}
                <div className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/30 to-black/5 transition-opacity duration-300" />
                
                {/* Hover shimmer */}
                <div className="absolute inset-0 bg-gradient-to-tr from-white/0 via-white/5 to-white/0 opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                {/* Node count badge */}
                <div className="absolute top-3.5 right-3.5 flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-black/30 backdrop-blur-md text-[11px] font-medium text-white/90 border border-white/10">
                  <Layers className="w-3 h-3" />
                  {template.nodeCount} nodes
                </div>

                {/* Bottom info */}
                <div className="absolute bottom-0 left-0 right-0 p-5">
                  {/* Genre badge + icon */}
                  <div className="flex items-center gap-2 mb-2.5">
                    <div
                      className="w-6 h-6 rounded-md flex items-center justify-center backdrop-blur-sm border border-white/15"
                      style={{ backgroundColor: template.accentColor + "40" }}
                    >
                      <span className="text-white">{template.icon}</span>
                    </div>
                    <span
                      className="text-[10px] font-bold px-2 py-0.5 rounded-md uppercase tracking-widest backdrop-blur-sm border border-white/10"
                      style={{ backgroundColor: template.accentColor + "35", color: "rgba(255,255,255,0.9)" }}
                    >
                      {template.genre}
                    </span>
                  </div>
                  
                  {/* Title */}
                  <h3 className="text-[18px] font-semibold text-white mb-1 tracking-tight group-hover:translate-x-0.5 transition-transform duration-300">
                    {template.name}
                  </h3>
                  
                  {/* Description */}
                  <p className="text-[12px] text-white/55 leading-relaxed line-clamp-2 group-hover:text-white/70 transition-colors duration-300">
                    {template.description}
                  </p>

                  {/* Hover CTA */}
                  <div className="flex items-center gap-1 mt-2.5 text-[11px] font-medium text-white/0 group-hover:text-white/70 transition-all duration-300 translate-y-1 group-hover:translate-y-0">
                    Open recipe
                    <ChevronRight className="w-3 h-3" />
                  </div>
                </div>
              </motion.button>
            ))}
          </div>
        </div>
      </main>


    </div>
  );
}
