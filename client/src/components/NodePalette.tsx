/*
  GenStudio — Node Palette
  Bottom-center toolbar — pill-shaped floating panel with piece type icons.
  Matches the Focused Workflows bottom toolbar aesthetic.
*/

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Wand2 } from "lucide-react";
import { CATEGORY_CONFIG, type NodeCategory } from "@/lib/gameData";
import { toast } from "sonner";

const PALETTE_ITEMS: { category: NodeCategory | "wild"; label: string; icon: string }[] = [
  { category: "character", label: "Character", icon: "🎭" },
  { category: "mechanic", label: "Mechanic", icon: "⚙️" },
  { category: "environment", label: "Environment", icon: "🌍" },
  { category: "economy", label: "Economy", icon: "💰" },
  { category: "narrative", label: "Narrative", icon: "📖" },
  { category: "audio", label: "Audio", icon: "🔊" },
  { category: "social", label: "Social", icon: "👥" },
  { category: "meta", label: "Meta", icon: "🎯" },
  { category: "wild", label: "Wild Card", icon: "✨" },
];

interface NodePaletteProps {
  onDragPiece: (category: NodeCategory) => void;
}

export default function NodePalette({ onDragPiece }: NodePaletteProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: 0.3, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
      className="absolute bottom-5 left-1/2 -translate-x-1/2 z-30 pointer-events-auto"
    >
      <div className="floating-panel flex items-center gap-0.5 px-2 py-1.5">
        {PALETTE_ITEMS.map((item, i) => {
          const isWild = item.category === "wild";
          const isHovered = hoveredIdx === i;

          return (
            <div
              key={item.category}
              className="relative"
              onMouseEnter={() => setHoveredIdx(i)}
              onMouseLeave={() => setHoveredIdx(null)}
            >
              <button
                draggable
                onDragStart={(e) => {
                  if (isWild) {
                    toast("Wild card: describe anything and AI will categorize it", { icon: "✨" });
                    return;
                  }
                  e.dataTransfer.setData("application/node-category", item.category);
                  onDragPiece(item.category as NodeCategory);
                }}
                onClick={() => {
                  if (isWild) {
                    toast("Feature coming soon: freeform wild card nodes", { icon: "✨" });
                  } else {
                    onDragPiece(item.category as NodeCategory);
                  }
                }}
                className={`
                  w-10 h-10 rounded-lg flex items-center justify-center text-base
                  transition-all duration-150
                  ${isWild
                    ? "hover:bg-primary/8"
                    : "hover:bg-muted/80"
                  }
                  ${isHovered ? "bg-muted/60 scale-110" : ""}
                  active:scale-95 cursor-grab active:cursor-grabbing
                `}
              >
                {isWild ? (
                  <Wand2 className="w-4 h-4 text-primary" />
                ) : (
                  <span>{item.icon}</span>
                )}
              </button>

              {/* Hover tooltip — above the toolbar */}
              <AnimatePresence>
                {isHovered && (
                  <motion.div
                    initial={{ opacity: 0, y: 4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 4 }}
                    transition={{ duration: 0.12 }}
                    className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 whitespace-nowrap pointer-events-none"
                  >
                    <div className="text-[11px] font-medium px-2.5 py-1 rounded-lg bg-foreground text-background shadow-md">
                      {item.label}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}

        {/* Separator before wild card is already implicit */}
      </div>
    </motion.div>
  );
}
