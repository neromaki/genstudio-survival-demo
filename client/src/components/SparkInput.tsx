/*
  GenStudio — Spark Input
  The initial prompt node that sits on the canvas.
  A floating white card with a pulsing glow, textarea, and suggestion chips.
  When submitted, it immediately calls onSubmit — the parent handles the rest.
*/

import { useState, useRef, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Sparkles, ArrowRight } from "lucide-react";

const EXAMPLE_SPARKS = [
  "a bear cub exploring ancient ruins to find its lost colony",
  "a racing game where gravity shifts every 30 seconds",
  "underwater city builder with rival factions",
  "rhythm-based dungeon crawler with procedural music",
  "cozy farming sim on a floating island",
];

interface SparkInputProps {
  onSubmit: (text: string) => void;
  isGenerating?: boolean;
}

export default function SparkInput({ onSubmit, isGenerating = false }: SparkInputProps) {
  const [sparkText, setSparkText] = useState("");
  const [placeholderIdx, setPlaceholderIdx] = useState(0);
  const inputRef = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const interval = setInterval(() => {
      setPlaceholderIdx((prev) => (prev + 1) % EXAMPLE_SPARKS.length);
    }, 4000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    const timer = setTimeout(() => inputRef.current?.focus(), 600);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = () => {
    if (!sparkText.trim() || isGenerating) return;
    onSubmit(sparkText);
  };

  return (
    <motion.div
      data-node-card
      initial={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      exit={{ opacity: 0, scale: 0.7, y: -20, transition: { duration: 0.4, ease: "easeIn" } }}
      transition={{ duration: 0.6, ease: [0.16, 1, 0.3, 1] }}
      className="absolute select-none z-30"
      style={{
        left: 0,
        top: 0,
        transform: "translate(-50%, -50%)",
      }}
    >
      <div className="floating-panel w-[400px] overflow-hidden">
        {/* Header */}
        <div className="px-5 pt-5 pb-2">
          <div className="flex items-center gap-2 mb-3">
            <div className="w-7 h-7 rounded-full bg-primary/10 flex items-center justify-center">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
            </div>
            <span className="text-sm font-semibold text-card-foreground">
              What's your game idea?
            </span>
          </div>
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            Describe your spark. We'll decompose it into a visual recipe you can shape and expand.
          </p>
        </div>

        {/* Input area */}
        <div className="px-5 pb-3">
          <div
            className={`relative rounded-lg border transition-all duration-300 ${
              isGenerating
                ? "border-primary/50 bg-primary/3"
                : "border-border hover:border-primary/30 bg-white"
            }`}
          >
            <textarea
              ref={inputRef}
              value={sparkText}
              onChange={(e) => setSparkText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  handleSubmit();
                }
              }}
              onPointerDown={(e) => e.stopPropagation()}
              disabled={isGenerating}
              className="w-full bg-transparent rounded-lg px-3.5 py-3 pr-12 text-[13px] resize-none focus:outline-none min-h-[72px] placeholder:text-muted-foreground/40 text-card-foreground"
              placeholder={EXAMPLE_SPARKS[placeholderIdx]}
              rows={3}
            />
            <button
              onClick={handleSubmit}
              disabled={isGenerating || !sparkText.trim()}
              onPointerDown={(e) => e.stopPropagation()}
              className="absolute right-2.5 bottom-2.5 w-8 h-8 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-all disabled:opacity-30 disabled:cursor-not-allowed"
            >
              {isGenerating ? (
                <motion.div
                  animate={{ rotate: 360 }}
                  transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                </motion.div>
              ) : (
                <ArrowRight className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>

        {/* Suggestion chips */}
        <AnimatePresence>
          {!isGenerating && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="px-5 pb-4 flex flex-wrap gap-1.5"
            >
              {EXAMPLE_SPARKS.slice(0, 3).map((spark, i) => (
                <button
                  key={i}
                  onClick={() => {
                    setSparkText(spark);
                    inputRef.current?.focus();
                  }}
                  onPointerDown={(e) => e.stopPropagation()}
                  className="text-[10px] px-2.5 py-1 rounded-full border border-border/60 text-muted-foreground hover:text-card-foreground hover:border-primary/30 hover:bg-primary/5 transition-all"
                >
                  {spark.length > 38 ? spark.slice(0, 38) + "..." : spark}
                </button>
              ))}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Generating state */}
        <AnimatePresence>
          {isGenerating && (
            <motion.div
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              className="px-5 pb-4"
            >
              <div className="flex items-center gap-2.5">
                <div className="flex gap-1">
                  {[0, 1, 2, 3, 4].map((i) => (
                    <motion.div
                      key={i}
                      className="w-1.5 h-1.5 rounded-full bg-primary"
                      animate={{ opacity: [0.3, 1, 0.3], scale: [0.8, 1.2, 0.8] }}
                      transition={{
                        duration: 1.2,
                        repeat: Infinity,
                        delay: i * 0.15,
                      }}
                    />
                  ))}
                </div>
                <span className="text-[11px] text-muted-foreground">
                  AI is designing your game recipe...
                </span>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
}
