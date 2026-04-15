/*
  GenStudio — Vibe Picker
  
  A floating modal that appears when adding a new node.
  Shows 3-4 vibe options specific to the node's category.
  The selected vibe shapes the node's title, description, and properties.
  
  DESIGN: Glassmorphic card with animated vibe options.
  Each option is a horizontal card with emoji, label, and description.
  Hover reveals a subtle glow in the category color.
  Selection triggers a satisfying pulse animation before closing.
*/

import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Sparkles } from "lucide-react";
import {
  CATEGORY_CONFIG,
  VIBE_OPTIONS,
  type NodeCategory,
  type VibeOption,
} from "@/lib/gameData";

interface VibePickerProps {
  category: NodeCategory;
  onSelect: (vibe: VibeOption) => void;
  onSkip: () => void;
  onClose: () => void;
}

export default function VibePicker({ category, onSelect, onSkip, onClose }: VibePickerProps) {
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [isExiting, setIsExiting] = useState(false);
  
  const config = CATEGORY_CONFIG[category];
  const vibes = VIBE_OPTIONS[category] || [];

  const handleSelect = (vibe: VibeOption) => {
    setSelectedId(vibe.id);
    // Brief pulse animation before closing
    setTimeout(() => {
      setIsExiting(true);
      setTimeout(() => onSelect(vibe), 200);
    }, 350);
  };

  const handleSkip = () => {
    setIsExiting(true);
    setTimeout(() => onSkip(), 200);
  };

  return (
    <AnimatePresence>
      {!isExiting && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 bg-black/20 backdrop-blur-[2px]"
            onClick={onClose}
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.92, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 10 }}
            transition={{ duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
            className="fixed inset-0 z-50 flex items-center justify-center pointer-events-none"
          >
            <div
              className="pointer-events-auto w-full max-w-md mx-4 bg-white rounded-2xl shadow-2xl border border-gray-100 overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              {/* Header */}
              <div className="px-5 pt-5 pb-3 flex items-start justify-between">
                <div className="flex items-center gap-3">
                  <div
                    className="w-10 h-10 rounded-xl flex items-center justify-center text-lg"
                    style={{ backgroundColor: config.bgColor }}
                  >
                    {config.icon}
                  </div>
                  <div>
                    <h3 className="text-[15px] font-semibold text-gray-900">
                      What's the vibe?
                    </h3>
                    <p className="text-[12px] text-gray-500 mt-0.5">
                      Choose a feel for this {config.label.toLowerCase()} node
                    </p>
                  </div>
                </div>
                <button
                  onClick={onClose}
                  className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-gray-100 transition-colors text-gray-400"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Vibe Options */}
              <div className="px-4 pb-2 space-y-2">
                {vibes.map((vibe, i) => {
                  const isSelected = selectedId === vibe.id;
                  return (
                    <motion.button
                      key={vibe.id}
                      initial={{ opacity: 0, x: -12 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.05 + i * 0.06, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      onClick={() => handleSelect(vibe)}
                      className={`
                        w-full text-left rounded-xl px-4 py-3 transition-all duration-200
                        border group relative overflow-hidden
                        ${isSelected
                          ? "border-blue-300 bg-blue-50/80 shadow-md scale-[1.02]"
                          : "border-gray-100 hover:border-gray-200 hover:bg-gray-50/50 hover:shadow-sm"
                        }
                      `}
                    >
                      {/* Selection pulse */}
                      {isSelected && (
                        <motion.div
                          initial={{ scale: 0, opacity: 0.5 }}
                          animate={{ scale: 3, opacity: 0 }}
                          transition={{ duration: 0.6 }}
                          className="absolute inset-0 rounded-xl"
                          style={{ backgroundColor: config.color }}
                        />
                      )}

                      <div className="relative flex items-start gap-3">
                        <span className="text-xl mt-0.5 flex-shrink-0">{vibe.emoji}</span>
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="text-[13px] font-semibold text-gray-900">
                              {vibe.label}
                            </span>
                            {isSelected && (
                              <motion.span
                                initial={{ scale: 0 }}
                                animate={{ scale: 1 }}
                                className="text-[10px] font-medium px-1.5 py-0.5 rounded-full bg-blue-500 text-white"
                              >
                                Selected
                              </motion.span>
                            )}
                          </div>
                          <p className="text-[12px] text-gray-500 mt-0.5 leading-relaxed">
                            {vibe.description}
                          </p>
                        </div>
                      </div>

                      {/* Hover glow line */}
                      <div
                        className="absolute left-0 top-0 bottom-0 w-[3px] rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-200"
                        style={{ backgroundColor: config.color }}
                      />
                    </motion.button>
                  );
                })}
              </div>

              {/* Footer */}
              <div className="px-5 py-3 flex items-center justify-between border-t border-gray-50">
                <button
                  onClick={handleSkip}
                  className="text-[12px] text-gray-400 hover:text-gray-600 transition-colors flex items-center gap-1"
                >
                  Skip — I'll define it myself
                </button>
                <div className="flex items-center gap-1.5 text-[11px] text-gray-300">
                  <Sparkles className="w-3 h-3" />
                  AI will adapt properties
                </div>
              </div>
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}
