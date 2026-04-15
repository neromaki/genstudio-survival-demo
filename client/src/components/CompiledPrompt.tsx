/*
  GenStudio — Compiled Prompt Panel
  Floating panel that slides in from the right.
  Shows the structured prompt compiled from the node graph.
  Matches Focused Workflows floating panel aesthetic.
*/

import { motion } from "framer-motion";
import { X, Copy, Rocket, Check } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";

interface CompiledPromptProps {
  prompt: string;
  onClose: () => void;
}

export default function CompiledPrompt({
  prompt,
  onClose,
}: CompiledPromptProps) {
  const [copied, setCopied] = useState(false);
  const [isSending, setIsSending] = useState(false);

  const handleCopy = () => {
    navigator.clipboard.writeText(prompt);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleSend = () => {
    setIsSending(true);
    setTimeout(() => {
      toast.success("Recipe sent to GenStudio! Your world is being created...", {
        icon: "🚀",
      });
      setIsSending(false);
    }, 1500);
  };

  return (
    <motion.div
      initial={{ opacity: 0, x: 40 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 40 }}
      transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
      className="absolute right-4 top-16 bottom-16 w-[400px] z-40 flex flex-col floating-panel overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-border/50">
        <div className="flex items-center gap-2">
          <Rocket className="w-4 h-4 text-primary" />
          <span className="text-sm font-semibold text-card-foreground">Compiled Recipe</span>
          <span className="tag-pill tag-pill-blue">GenStudio Prompt</span>
        </div>
        <button
          onClick={onClose}
          className="p-1 rounded-lg hover:bg-muted transition-colors"
        >
          <X className="w-4 h-4 text-muted-foreground" />
        </button>
      </div>

      {/* Prompt content */}
      <div className="flex-1 overflow-auto p-4">
        <pre className="text-[12px] font-mono text-foreground/80 whitespace-pre-wrap leading-relaxed">
          {prompt}
        </pre>
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 px-4 py-3 border-t border-border/50">
        <button
          onClick={handleCopy}
          className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border border-border hover:bg-muted transition-all"
        >
          {copied ? (
            <Check className="w-3.5 h-3.5 text-green-600" />
          ) : (
            <Copy className="w-3.5 h-3.5 text-muted-foreground" />
          )}
          {copied ? "Copied" : "Copy"}
        </button>
        <button
          onClick={handleSend}
          disabled={isSending}
          className="flex-1 flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold rounded-full bg-primary text-primary-foreground hover:bg-primary/90 transition-all disabled:opacity-50"
        >
          {isSending ? (
            <>
              <motion.div
                animate={{ rotate: 360 }}
                transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
              >
                <Rocket className="w-3.5 h-3.5" />
              </motion.div>
              Sending to GenStudio...
            </>
          ) : (
            <>
              <Rocket className="w-3.5 h-3.5" />
              Create Game
            </>
          )}
        </button>
      </div>
    </motion.div>
  );
}
