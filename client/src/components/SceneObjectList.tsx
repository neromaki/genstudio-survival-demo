/*
 * SceneObjectList — Floating panel below chat showing scene object hierarchy
 * Design: Warm Studio — white card, warm shadow, collapsible
 * Shows all scene objects with type icons and colour swatches
 * In focus mode, list shrinks to only essential objects
 */
import { useState } from "react";
import {
  ChevronDown,
  ChevronRight,
  Box,
  TreePine,
  User,
  Layers,
} from "lucide-react";
import type { SceneObjectInfo } from "./ThreeScene";

interface SceneObjectListProps {
  objects: SceneObjectInfo[];
  selectedObject: string | null;
  onSelectObject: (name: string | null) => void;
  focusMode?: boolean;
}

const typeIcons: Record<string, typeof Box> = {
  Box: Box,
  Capsule: User,
  Tree: TreePine,
};

export default function SceneObjectList({
  objects,
  selectedObject,
  onSelectObject,
  focusMode = false,
}: SceneObjectListProps) {
  const [isExpanded, setIsExpanded] = useState(true);

  // Filter out trunk entries (they're visual duplicates)
  const displayObjects = objects.filter(
    (o) => !o.name.includes("Trunk")
  );

  // In focus mode, only show essential objects
  const visibleObjects = focusMode
    ? displayObjects.filter((o) => o.isEssential)
    : displayObjects;

  return (
    <div
      className="absolute left-4 z-30 transition-all duration-500 ease-out"
      style={{
        bottom: 80,
        width: 240,
        maxHeight: 260,
        boxShadow:
          "0 4px 24px rgba(139,119,101,0.12), 0 1px 4px rgba(139,119,101,0.08)",
        borderRadius: 14,
        overflow: "hidden",
        backgroundColor: "white",
        opacity: focusMode ? 0 : 1,
        transform: focusMode ? "translateY(12px)" : "translateY(0)",
        pointerEvents: focusMode ? "none" : "auto",
      }}
    >
      {/* Header */}
      <button
        onClick={() => setIsExpanded(!isExpanded)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-accent/30 transition-colors"
      >
        <div className="flex items-center gap-1.5">
          <Layers className="w-4 h-4 text-muted-foreground" />
          <span className="text-sm font-semibold text-foreground">
            Scene Objects
          </span>
          <span className="text-[11px] text-muted-foreground ml-1">
            ({visibleObjects.length})
          </span>
        </div>
        {isExpanded ? (
          <ChevronDown className="w-3.5 h-3.5 text-muted-foreground" />
        ) : (
          <ChevronRight className="w-3.5 h-3.5 text-muted-foreground" />
        )}
      </button>

      {isExpanded && (
        <div className="px-2 pb-2 overflow-y-auto" style={{ maxHeight: 210 }}>
          {visibleObjects.map((obj) => {
            const Icon = typeIcons[obj.type] || Box;
            const isSelected = selectedObject === obj.name;
            return (
              <button
                key={obj.name}
                onClick={() =>
                  onSelectObject(isSelected ? null : obj.name)
                }
                className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-left transition-all duration-200 ${
                  isSelected
                    ? "bg-indigo/8"
                    : "hover:bg-accent/50"
                }`}
                style={
                  isSelected
                    ? { backgroundColor: "rgba(91,95,199,0.08)" }
                    : undefined
                }
              >
                <Icon className="w-3.5 h-3.5 text-muted-foreground shrink-0" />
                <span
                  className={`text-[13px] truncate ${
                    isSelected
                      ? "font-medium text-foreground"
                      : "text-muted-foreground"
                  }`}
                >
                  {obj.name}
                </span>
                <div
                  className="w-3 h-3 rounded-full shrink-0 ml-auto"
                  style={{ backgroundColor: obj.color }}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}
