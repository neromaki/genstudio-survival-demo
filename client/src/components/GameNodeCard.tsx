/*
  GenStudio Game Node Card — Intelligent Properties
  
  FEATURES:
  - Smart property controls: sliders, steppers, dropdowns, toggles
  - "Why this value?" AI tooltips on property values
  - Property change ripple effects (shimmer on connected nodes)
  - Conflict warnings with amber badges
  - Discoverable editing with always-visible edit icons
  - Inline editing: double-click title or description to edit
  - Regenerate button with shimmer animation + content swap
  - NO emotion chips or emotional DNA
*/

import { useRef, useState, useCallback, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Plus, Sparkles, X, RefreshCw, ChevronRight, Pencil, AlertTriangle, Brain, ChevronDown, ChevronUp, Info } from "lucide-react";
import {
  CATEGORY_CONFIG,
  type GameNode,
  type NodeCategory,
  type NodeProperty,
  type ActiveWarning,
} from "@/lib/gameData";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import { toast } from "sonner";

/* Regenerate content variants — canned alternatives for the shimmer demo */
const REGEN_VARIANTS: Record<string, { title: string; description: string }[]> = {
  "mech-physics": [
    { title: "Kart Handling", description: "Weight-based steering with momentum. Heavier karts drift wider, lighter karts snap tighter." },
    { title: "Physics Engine", description: "Arcade physics with subtle realism. Gravity affects jumps, collisions transfer momentum." },
  ],
  "env-tracks": [
    { title: "World Circuits", description: "Floating sky islands, neon cityscapes, underwater glass tunnels, and lava-carved canyons." },
    { title: "Dynamic Tracks", description: "Tracks that change each lap — bridges collapse, shortcuts open, weather shifts." },
  ],
  "econ-items": [
    { title: "Power-Up Arsenal", description: "Homing shells, speed mushrooms, lightning bolts, and defensive shields. Position-based drop rates." },
    { title: "Tactical Items", description: "Strategic power-ups: decoy traps, speed siphon, gravity flip, and team boost aura." },
  ],
  "char-racers": [
    { title: "Champion Roster", description: "12 racers across 4 weight classes. Each has a unique special ability and personality." },
    { title: "Racer Archetypes", description: "Speed demon, tank, trickster, balanced. Each archetype unlocks different playstyles." },
  ],
};

/* ─── Inline Editable Field ─── */
function EditableText({
  value,
  onChange,
  className,
  as = "span",
  multiline = false,
  placeholder = "Type here...",
}: {
  value: string;
  onChange: (val: string) => void;
  className?: string;
  as?: "span" | "h3" | "p";
  multiline?: boolean;
  placeholder?: string;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const inputRef = useRef<HTMLInputElement | HTMLTextAreaElement>(null);

  useEffect(() => { setDraft(value); }, [value]);

  useEffect(() => {
    if (isEditing && inputRef.current) {
      inputRef.current.focus();
      inputRef.current.select();
    }
  }, [isEditing]);

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed && trimmed !== value) {
      onChange(trimmed);
      toast.success("Updated", { duration: 1500 });
    } else {
      setDraft(value);
    }
    setIsEditing(false);
  };

  const cancel = () => { setDraft(value); setIsEditing(false); };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); commit(); }
    else if (e.key === "Escape") { cancel(); }
  };

  if (isEditing) {
    const sharedClasses = `w-full bg-white border border-blue-300 rounded-md px-1.5 py-0.5 outline-none ring-2 ring-blue-100 transition-all ${className}`;
    return (
      <div className="relative" onPointerDown={(e) => e.stopPropagation()}>
        {multiline ? (
          <textarea
            ref={inputRef as React.RefObject<HTMLTextAreaElement>}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={handleKeyDown}
            className={`${sharedClasses} resize-none min-h-[3em]`}
            rows={3}
            placeholder={placeholder}
          />
        ) : (
          <input
            ref={inputRef as React.RefObject<HTMLInputElement>}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={commit}
            onKeyDown={handleKeyDown}
            className={sharedClasses}
            placeholder={placeholder}
          />
        )}
        <div className="absolute -bottom-5 right-0 flex gap-1">
          <span className="text-[8px] text-gray-400">Enter to save · Esc to cancel</span>
        </div>
      </div>
    );
  }

  const Tag = as;
  return (
    <Tag
      className={`${className} group/edit relative cursor-text rounded-[3px] transition-colors hover:bg-blue-50/60`}
      onDoubleClick={(e) => { e.stopPropagation(); setIsEditing(true); }}
      title="Double-click to edit"
    >
      {value}
      <Pencil className="w-2.5 h-2.5 text-blue-400 opacity-60 group-hover/edit:opacity-100 transition-opacity inline-block ml-1 -mt-0.5" />
    </Tag>
  );
}

/* ─── Smart Property Control ─── */
function SmartPropertyControl({
  prop,
  categoryColor,
  onChange,
  warning,
}: {
  prop: NodeProperty;
  categoryColor: string;
  onChange: (key: string, newValue: string | number | boolean) => void;
  warning?: ActiveWarning;
}) {
  const controlType = prop.controlType || inferControlType(prop);

  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    onChange(prop.key, val);
  };

  const handleStepperChange = (delta: number) => {
    if (typeof prop.value !== "number") return;
    const step = prop.step || 1;
    const newVal = Math.min(prop.max ?? Infinity, Math.max(prop.min ?? -Infinity, prop.value + delta * step));
    onChange(prop.key, newVal);
  };

  const handleDropdownChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    onChange(prop.key, e.target.value);
  };

  const handleToggleChange = () => {
    onChange(prop.key, typeof prop.value === "boolean" ? !prop.value : prop.value === "Yes" ? "No" : "Yes");
  };

  return (
    <div className="group/prop">
      <div className="flex items-center justify-between gap-2">
        {/* Key label */}
        <span className="text-[10px] text-gray-400 font-medium shrink-0 flex items-center gap-1">
          {prop.key}
          {warning && (
            <Tooltip>
              <TooltipTrigger asChild>
                <span className="inline-flex">
                  <AlertTriangle className="w-2.5 h-2.5 text-amber-500" />
                </span>
              </TooltipTrigger>
              <TooltipContent side="top" className="max-w-[220px] text-[10px] bg-amber-50 text-amber-900 border-amber-200">
                <div className="flex items-start gap-1.5">
                  <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                  <span>{warning.message}</span>
                </div>
              </TooltipContent>
            </Tooltip>
          )}
        </span>

        {/* Value + control */}
        <div className="flex items-center gap-1.5 min-w-0">
          {/* "Why this value?" tooltip */}
          {prop.aiReason && (
            <Tooltip>
              <TooltipTrigger asChild>
                <button
                  className="opacity-0 group-hover/prop:opacity-100 transition-opacity p-0.5 rounded hover:bg-gray-100"
                  onPointerDown={(e) => e.stopPropagation()}
                  onClick={(e) => e.stopPropagation()}
                >
                  <Brain className="w-2.5 h-2.5 text-blue-400" />
                </button>
              </TooltipTrigger>
              <TooltipContent side="left" className="max-w-[200px] text-[10px]">
                <div className="flex items-start gap-1.5">
                  <Brain className="w-3 h-3 text-blue-400 shrink-0 mt-0.5" />
                  <span>{prop.aiReason}</span>
                </div>
              </TooltipContent>
            </Tooltip>
          )}

          {controlType === "slider" && typeof prop.value === "number" && (
            <div className="flex items-center gap-1.5" onPointerDown={(e) => e.stopPropagation()}>
              <span className="text-[10px] text-gray-700 font-semibold tabular-nums w-8 text-right">
                {prop.value}
              </span>
              <input
                type="range"
                min={prop.min ?? 0}
                max={prop.max ?? 200}
                step={prop.step ?? 1}
                value={prop.value}
                onChange={handleSliderChange}
                className="w-16 h-1 rounded-full appearance-none cursor-pointer"
                style={{
                  accentColor: categoryColor,
                  background: `linear-gradient(to right, ${categoryColor} ${((prop.value - (prop.min ?? 0)) / ((prop.max ?? 200) - (prop.min ?? 0))) * 100}%, #e5e7eb ${((prop.value - (prop.min ?? 0)) / ((prop.max ?? 200) - (prop.min ?? 0))) * 100}%)`,
                }}
              />
              {prop.unit && <span className="text-[9px] text-gray-400 font-normal">{prop.unit}</span>}
            </div>
          )}

          {controlType === "stepper" && typeof prop.value === "number" && (
            <div className="flex items-center gap-0.5" onPointerDown={(e) => e.stopPropagation()}>
              <button
                onClick={() => handleStepperChange(-1)}
                className="w-4 h-4 rounded flex items-center justify-center hover:bg-gray-100 transition-colors"
              >
                <ChevronDown className="w-2.5 h-2.5 text-gray-400" />
              </button>
              <span className="text-[10px] text-gray-700 font-semibold tabular-nums min-w-[16px] text-center">
                {prop.value}
              </span>
              <button
                onClick={() => handleStepperChange(1)}
                className="w-4 h-4 rounded flex items-center justify-center hover:bg-gray-100 transition-colors"
              >
                <ChevronUp className="w-2.5 h-2.5 text-gray-400" />
              </button>
              {prop.unit && <span className="text-[9px] text-gray-400 font-normal">{prop.unit}</span>}
            </div>
          )}

          {controlType === "dropdown" && (
            <div onPointerDown={(e) => e.stopPropagation()}>
              <select
                value={String(prop.value)}
                onChange={handleDropdownChange}
                className="text-[10px] text-gray-700 font-semibold bg-transparent border-none outline-none cursor-pointer pr-3 py-0 appearance-none hover:text-blue-600 transition-colors"
                style={{ backgroundImage: "none" }}
              >
                {(prop.options || [String(prop.value)]).map(opt => (
                  <option key={opt} value={opt}>{opt}</option>
                ))}
              </select>
              <ChevronDown className="w-2 h-2 text-gray-300 inline-block -ml-2 pointer-events-none" />
            </div>
          )}

          {controlType === "toggle" && (
            <div onPointerDown={(e) => e.stopPropagation()}>
              <button
                onClick={handleToggleChange}
                className={`relative w-7 h-3.5 rounded-full transition-colors ${
                  (prop.value === true || prop.value === "Yes") ? "" : "bg-gray-200"
                }`}
                style={{
                  backgroundColor: (prop.value === true || prop.value === "Yes") ? categoryColor : undefined,
                }}
              >
                <div
                  className={`absolute top-0.5 w-2.5 h-2.5 rounded-full bg-white shadow-sm transition-transform ${
                    (prop.value === true || prop.value === "Yes") ? "translate-x-3.5" : "translate-x-0.5"
                  }`}
                />
              </button>
            </div>
          )}

          {controlType === "text" && (
            <span className="text-[10px] text-gray-700 font-semibold tabular-nums truncate max-w-[120px]">
              {String(prop.value)}
              {prop.unit && <span className="text-gray-400 font-normal ml-0.5">{prop.unit}</span>}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

/* Infer control type from property data */
function inferControlType(prop: NodeProperty): string {
  if (prop.controlType) return prop.controlType;
  if (typeof prop.value === "boolean") return "toggle";
  if (prop.value === "Yes" || prop.value === "No") return "toggle";
  if (prop.options && prop.options.length > 0) return "dropdown";
  if (typeof prop.value === "number") {
    if (prop.min !== undefined || prop.max !== undefined) return "slider";
    if (prop.value <= 20 && Number.isInteger(prop.value)) return "stepper";
    return "slider";
  }
  // String values with "/" are likely enums
  if (typeof prop.value === "string" && prop.value.includes(" / ")) return "dropdown";
  return "text";
}

interface GameNodeCardProps {
  node: GameNode;
  isSelected: boolean;
  isVisible: boolean;
  onSelect: (id: string) => void;
  onToggleExpand: (id: string) => void;
  onAddChild: (parentId: string, category: NodeCategory, title: string, description: string) => void;
  onDragNode: (nodeId: string, dx: number, dy: number) => void;
  onUpdateNode?: (nodeId: string, updates: { title?: string; description?: string }) => void;
  onPropertyChange?: (nodeId: string, propertyKey: string, newValue: string | number | boolean) => void;
  scale: number;
  initialExpanded?: boolean;
  isRippling?: boolean;
  warnings?: ActiveWarning[];
}

export default function GameNodeCard({
  node, isSelected, isVisible, onSelect, onToggleExpand,
  onAddChild, onDragNode, onUpdateNode, onPropertyChange, scale,
  isRippling, warnings,
}: GameNodeCardProps) {
  const config = CATEGORY_CONFIG[node.category];
  const isSparkNode = node.id === "spark";
  const [isDragging, setIsDragging] = useState(false);
  const [isDetailOpen, setIsDetailOpen] = useState(node.isExpanded);
  const [isHovered, setIsHovered] = useState(false);
  const [isRegenerating, setIsRegenerating] = useState(false);
  const [regenIndex, setRegenIndex] = useState(0);
  const [displayTitle, setDisplayTitle] = useState(node.title);
  const [displayDesc, setDisplayDesc] = useState(node.description);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);

  // Sync display values when node data changes (e.g., from ripple effects)
  useEffect(() => { setDisplayTitle(node.title); }, [node.title]);
  useEffect(() => { setDisplayDesc(node.description); }, [node.description]);

  const handlePointerDown = useCallback((e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const target = e.target as HTMLElement;
    if (target.closest("input") || target.closest("textarea") || target.closest("select") || target.closest("[data-no-drag]")) return;
    e.stopPropagation();
    e.preventDefault();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    dragStartRef.current = { x: e.clientX, y: e.clientY };
    setIsDragging(false);
  }, []);

  const handlePointerMove = useCallback((e: React.PointerEvent) => {
    if (!dragStartRef.current) return;
    const dx = (e.clientX - dragStartRef.current.x) / scale;
    const dy = (e.clientY - dragStartRef.current.y) / scale;
    if (!isDragging && (Math.abs(dx) > 3 || Math.abs(dy) > 3)) setIsDragging(true);
    if (isDragging || Math.abs(dx) > 3 || Math.abs(dy) > 3) {
      onDragNode(node.id, dx, dy);
      dragStartRef.current = { x: e.clientX, y: e.clientY };
    }
  }, [isDragging, node.id, onDragNode, scale]);

  const handlePointerUp = useCallback((_e: React.PointerEvent) => {
    const wasDragging = isDragging;
    dragStartRef.current = null;
    setIsDragging(false);
    if (!wasDragging) {
      if (!isDetailOpen) setIsDetailOpen(true);
      onSelect(node.id);
    }
  }, [isDragging, node.id, onSelect, isDetailOpen]);

  const handleRegenerate = useCallback((e: React.PointerEvent | React.MouseEvent) => {
    e.stopPropagation();
    if (isRegenerating) return;
    setIsRegenerating(true);
    const variants = REGEN_VARIANTS[node.id];
    setTimeout(() => {
      if (variants && variants.length > 0) {
        const idx = regenIndex % variants.length;
        setDisplayTitle(variants[idx].title);
        setDisplayDesc(variants[idx].description);
        setRegenIndex(prev => prev + 1);
        if (onUpdateNode) onUpdateNode(node.id, { title: variants[idx].title, description: variants[idx].description });
        toast.success("Content regenerated", { icon: "✨" });
      } else {
        toast.success("Content regenerated", { icon: "✨" });
      }
      setIsRegenerating(false);
    }, 1200);
  }, [isRegenerating, node.id, regenIndex, onUpdateNode]);

  const handleTitleChange = useCallback((newTitle: string) => {
    setDisplayTitle(newTitle);
    if (onUpdateNode) onUpdateNode(node.id, { title: newTitle });
  }, [node.id, onUpdateNode]);

  const handleDescChange = useCallback((newDesc: string) => {
    setDisplayDesc(newDesc);
    if (onUpdateNode) onUpdateNode(node.id, { description: newDesc });
  }, [node.id, onUpdateNode]);

  const handlePropertyChange = useCallback((key: string, newValue: string | number | boolean) => {
    if (onPropertyChange) onPropertyChange(node.id, key, newValue);
  }, [node.id, onPropertyChange]);

  if (!isVisible) return null;

  const suggestions = node.suggestedChildren || [];
  const nodeWarnings = warnings?.filter(w => w.nodeId === node.id) || [];

  // Prepare properties with inferred control types for the dropdown auto-split
  const processedProperties = (node.properties || []).map(prop => {
    // Auto-split "X / Y / Z" string values into dropdown options
    if (!prop.options && typeof prop.value === "string" && prop.value.includes(" / ")) {
      return { ...prop, options: prop.value.split(" / ").map(s => s.trim()), value: prop.value.split(" / ")[0].trim() };
    }
    return prop;
  });

  return (
    <motion.div
      data-node-card
      initial={{ opacity: 0, scale: 0.3 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.5, ease: [0.34, 1.56, 0.64, 1] }}
      className={`absolute select-none ${isSparkNode ? "z-20" : "z-10"} ${isDragging ? "z-50" : ""}`}
      style={{ left: node.x, top: node.y, transform: "translate(-50%, -50%)" }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerEnter={() => setIsHovered(true)}
      onPointerLeave={() => setIsHovered(false)}
    >
      <AnimatePresence mode="wait">
        {isDetailOpen ? (
          /* ─── EXPANDED CARD ─── */
          <motion.div
            key="expanded"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className={`overflow-hidden rounded-xl bg-white ${
              isSparkNode ? "w-[300px]" : "w-[280px]"
            } ${isDragging ? "shadow-2xl scale-[1.02]" : isHovered ? "shadow-xl" : "shadow-lg"} ${
              isSelected ? "ring-2 ring-offset-2 ring-offset-white" : ""
            }`}
            style={{
              cursor: isDragging ? "grabbing" : "grab",
              border: `1px solid ${config.color}18`,
              ...(isSelected ? { ringColor: config.color } : {}),
            }}
          >
            {/* Ripple shimmer overlay */}
            <AnimatePresence>
              {isRippling && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-0 z-30 pointer-events-none rounded-xl overflow-hidden"
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${config.color}15, transparent)`,
                      animation: "shimmer 1.5s ease-in-out infinite",
                      backgroundSize: "200% 100%",
                    }}
                  />
                  <div className="absolute top-2 right-2 flex items-center gap-1 bg-white/90 backdrop-blur-sm rounded-full px-2 py-0.5 shadow-sm">
                    <motion.div
                      animate={{ opacity: [0.4, 1, 0.4] }}
                      transition={{ duration: 1, repeat: Infinity }}
                    >
                      <Brain className="w-2.5 h-2.5 text-blue-500" />
                    </motion.div>
                    <span className="text-[8px] font-medium text-blue-600">AI analyzing...</span>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            {/* Category color bar */}
            <div className="h-1 w-full" style={{ background: `linear-gradient(90deg, ${config.color}, ${config.color}50)` }} />

            {/* Header row */}
            <div className="flex items-center gap-2 px-3 py-2">
              <div
                className="w-5 h-5 rounded-md flex items-center justify-center text-[11px] shrink-0"
                style={{ backgroundColor: `${config.color}12` }}
              >
                {config.icon}
              </div>
              <span className="text-[10px] font-bold uppercase tracking-wider" style={{ color: config.color }}>
                {config.label}
              </span>
              {/* Vibe badge */}
              {node.vibe && (
                <span className="text-[9px] font-medium px-1.5 py-0.5 rounded-full bg-gray-100 text-gray-600 truncate max-w-[100px]">
                  {node.vibe}
                </span>
              )}
              {/* Warning count badge */}
              {nodeWarnings.length > 0 && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="flex items-center gap-0.5 bg-amber-50 text-amber-600 rounded-full px-1.5 py-0.5 text-[8px] font-bold">
                      <AlertTriangle className="w-2.5 h-2.5" />
                      {nodeWarnings.length}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent side="top" className="max-w-[240px] text-[10px] bg-amber-50 text-amber-900 border-amber-200">
                    {nodeWarnings.map((w, i) => (
                      <div key={i} className="flex items-start gap-1.5 mb-1 last:mb-0">
                        <AlertTriangle className="w-3 h-3 text-amber-500 shrink-0 mt-0.5" />
                        <span>{w.message}</span>
                      </div>
                    ))}
                  </TooltipContent>
                </Tooltip>
              )}
              <div className="flex-1" />
              {!isSparkNode && (
                <button
                  onClick={handleRegenerate}
                  onPointerDown={(e) => e.stopPropagation()}
                  className={`p-1 rounded-md transition-colors ${isRegenerating ? "animate-spin" : "hover:bg-gray-100"}`}
                  title="Regenerate content"
                >
                  <RefreshCw className="w-3 h-3 text-gray-400" />
                </button>
              )}
              <button
                onClick={(e) => { e.stopPropagation(); setIsDetailOpen(false); }}
                onPointerDown={(e) => e.stopPropagation()}
                className="p-1 rounded-md hover:bg-gray-100 transition-colors"
              >
                <X className="w-3 h-3 text-gray-400" />
              </button>
            </div>

            {/* Shimmer overlay during regeneration */}
            {isRegenerating && (
              <div className="relative mx-3 mb-2">
                <div className="h-16 rounded-lg bg-gradient-to-r from-gray-100 via-gray-50 to-gray-100 animate-pulse overflow-hidden">
                  <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/60 to-transparent"
                    style={{ animation: "shimmer 1.2s infinite", backgroundSize: "200% 100%" }} />
                </div>
              </div>
            )}

            {/* Concept art */}
            {!isRegenerating && node.imageUrl && (
              <div className="px-3">
                <div className="rounded-lg overflow-hidden aspect-[16/9] relative group">
                  <img src={node.imageUrl} alt={displayTitle} className="w-full h-full object-cover pointer-events-none" loading="lazy" draggable={false} />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/40 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex items-end p-2">
                    <button
                      className="text-[9px] text-white flex items-center gap-1 bg-white/20 backdrop-blur-md rounded-full px-2.5 py-1 hover:bg-white/30 transition-colors"
                      onPointerDown={(e) => e.stopPropagation()}
                      onClick={handleRegenerate}
                    >
                      <Sparkles className="w-2.5 h-2.5" />
                      Regenerate art
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Title + description — INLINE EDITABLE */}
            {!isRegenerating && (
              <motion.div
                key={`content-${displayTitle}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.3 }}
                className="px-3 py-2"
              >
                <EditableText
                  value={displayTitle}
                  onChange={handleTitleChange}
                  as="h3"
                  className={`font-bold leading-tight mb-1 text-gray-900 block ${isSparkNode ? "text-sm" : "text-[13px]"}`}
                  placeholder="Node title..."
                />
                <EditableText
                  value={displayDesc}
                  onChange={handleDescChange}
                  as="p"
                  multiline
                  className="text-[11px] text-gray-500 leading-relaxed block"
                  placeholder="Describe this node..."
                />
              </motion.div>
            )}

            {/* Smart Properties */}
            {!isRegenerating && processedProperties.length > 0 && (
              <div className="px-3 pb-2">
                <div className="rounded-lg bg-gray-50/80 border border-gray-100 overflow-hidden">
                  <div className="flex items-center gap-1 px-2.5 py-1 border-b border-gray-100/80">
                    <span className="text-[8px] font-bold text-gray-400 uppercase tracking-wider">Properties</span>
                    <Tooltip>
                      <TooltipTrigger asChild>
                        <button
                          className="p-0.5 rounded hover:bg-gray-100 transition-colors"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => e.stopPropagation()}
                        >
                          <Info className="w-2.5 h-2.5 text-gray-300" />
                        </button>
                      </TooltipTrigger>
                      <TooltipContent side="top" className="text-[10px] max-w-[180px]">
                        Adjust properties to tune this node. Changes may ripple to connected nodes.
                      </TooltipContent>
                    </Tooltip>
                  </div>
                  {processedProperties.map((prop, i) => {
                    const propWarning = nodeWarnings.find(w => w.propertyKey === prop.key);
                    return (
                      <div
                        key={prop.key}
                        className={`px-2.5 py-1.5 ${i !== 0 ? "border-t border-gray-100/80" : ""} ${
                          propWarning ? "bg-amber-50/50" : ""
                        } hover:bg-gray-100/50 transition-colors`}
                      >
                        <SmartPropertyControl
                          prop={prop}
                          categoryColor={config.color}
                          onChange={handlePropertyChange}
                          warning={propWarning}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* AI Suggestions */}
            {suggestions.length > 0 && (
              <div className="px-3 pb-3 border-t border-gray-100 pt-2">
                <div className="text-[9px] font-bold text-gray-400 uppercase tracking-wider mb-1.5 flex items-center gap-1">
                  <Sparkles className="w-2.5 h-2.5" />
                  AI Suggestions
                </div>
                <div className="flex flex-col gap-0.5">
                  {suggestions.map((child, i) => (
                    <button
                      key={i}
                      onClick={(e) => { e.stopPropagation(); onAddChild(node.id, child.category, child.title, child.description); }}
                      onPointerDown={(e) => e.stopPropagation()}
                      className="flex items-center gap-2 px-2 py-1.5 rounded-lg hover:bg-gray-50 transition-all text-left group"
                    >
                      <Plus className="w-3 h-3 text-gray-300 group-hover:text-blue-500 transition-colors shrink-0" />
                      <div className="min-w-0 flex-1">
                        <div className="text-[11px] font-medium text-gray-700 truncate">{child.title}</div>
                        <div className="text-[9px] text-gray-400 truncate">{child.description}</div>
                      </div>
                      <span className="text-[9px] shrink-0">{CATEGORY_CONFIG[child.category].icon}</span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </motion.div>
        ) : (
          /* ─── COMPACT PILL ─── */
          <motion.div
            key="pill"
            initial={{ opacity: 0, scale: 0.92 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.92 }}
            transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
            className="relative group"
            style={{ cursor: isDragging ? "grabbing" : "grab" }}
          >
            {/* Ripple shimmer on pill */}
            <AnimatePresence>
              {isRippling && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  className="absolute inset-0 z-10 pointer-events-none rounded-full overflow-hidden"
                >
                  <div
                    className="absolute inset-0"
                    style={{
                      background: `linear-gradient(90deg, transparent, ${config.color}20, transparent)`,
                      animation: "shimmer 1.5s ease-in-out infinite",
                      backgroundSize: "200% 100%",
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>

            <div
              className={`flex items-center gap-2 rounded-full transition-all duration-200 ease-out ${
                isSparkNode ? "pl-2 pr-5 py-2" : "pl-1.5 pr-4 py-1.5"
              } ${isDragging ? "scale-[1.06] shadow-xl" : isHovered ? "shadow-lg scale-[1.02]" : "shadow-md"} ${
                isSelected ? "ring-2 ring-offset-2 ring-offset-white" : ""
              }`}
              style={{ 
                background: "white", 
                borderLeft: `3px solid ${config.color}`,
                ...(isSelected ? { ringColor: config.color } : {}),
              }}
            >
              <div
                className={`shrink-0 rounded-full flex items-center justify-center ${isSparkNode ? "w-8 h-8 text-base" : "w-6 h-6 text-xs"}`}
                style={{ backgroundColor: `${config.color}12` }}
              >
                <span>{config.icon}</span>
              </div>
              <div className="min-w-0">
                <span className={`font-semibold text-gray-900 block truncate leading-tight ${isSparkNode ? "text-[13px]" : "text-[11px]"}`}>
                  {displayTitle}
                </span>
                {isSparkNode && (
                  <span className="text-[9px] text-gray-400 block truncate leading-tight">
                    {node.children.length} connected
                  </span>
                )}
              </div>
              {/* Warning indicator on pill */}
              {nodeWarnings.length > 0 && (
                <span className="w-2 h-2 rounded-full bg-amber-400 shrink-0" />
              )}
              {!isSparkNode && node.children.length > 0 && (
                <span
                  className="text-[8px] font-bold rounded-full w-4 h-4 flex items-center justify-center shrink-0"
                  style={{ backgroundColor: `${config.color}12`, color: config.color }}
                >
                  {node.children.length}
                </span>
              )}
              {!isSparkNode && (
                <ChevronRight className="w-3 h-3 text-gray-300 shrink-0" />
              )}
            </div>

            {/* Hover tooltip — description only */}
            <AnimatePresence>
              {isHovered && !isDragging && (
                <motion.div
                  initial={{ opacity: 0, y: 4, scale: 0.96 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: 4, scale: 0.96 }}
                  transition={{ duration: 0.15 }}
                  className="absolute left-1/2 -translate-x-1/2 top-full mt-2 z-50 pointer-events-none"
                >
                  <div className="bg-gray-900 text-white text-[10px] leading-relaxed px-3 py-2 rounded-lg max-w-[220px] shadow-xl">
                    <p className="line-clamp-3">{displayDesc}</p>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
