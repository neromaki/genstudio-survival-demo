/*
 * BottomToolbar — Floating bottom-centre toolbar with 5 icon buttons
 * Design: White pill card, warm shadow, matching Spatial AI reference
 * Icons: Image, Pen, Target, Person, Edit
 */
import { Image, Pen, Crosshair, User, Pencil } from "lucide-react";

interface BottomToolbarProps {
  focusMode?: boolean;
}

export default function BottomToolbar({ focusMode }: BottomToolbarProps) {
  const tools = [
    { icon: Image, label: "Media" },
    { icon: Pen, label: "Draw" },
    { icon: Crosshair, label: "Target" },
    { icon: User, label: "Avatar" },
    { icon: Pencil, label: "Edit" },
  ];

  return (
    <div
      className="absolute bottom-6 left-1/2 -translate-x-1/2 z-40 transition-all duration-400 ease-out"
      style={{
        opacity: focusMode ? 0 : 1,
        transform: `translateX(-50%) translateY(${focusMode ? "20px" : "0"})`,
        pointerEvents: focusMode ? "none" : "auto",
      }}
    >
      <div
        className="flex items-center gap-1 px-3 py-2.5 bg-white rounded-2xl"
        style={{
          boxShadow:
            "0 2px 12px rgba(0,0,0,0.08), 0 1px 4px rgba(0,0,0,0.05)",
          border: "1px solid #E4E6EB",
        }}
      >
        {tools.map((tool) => (
          <button
            key={tool.label}
            className="w-10 h-10 flex items-center justify-center rounded-xl hover:bg-accent/60 transition-colors group"
            title={tool.label}
          >
            <tool.icon className="w-5 h-5 text-muted-foreground group-hover:text-foreground transition-colors" />
          </button>
        ))}
      </div>
    </div>
  );
}
