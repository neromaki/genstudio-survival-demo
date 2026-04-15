/*
 * TooltipNarrative — Guided tooltip overlay for prototype demos
 * Design: Warm Studio — warm white card, indigo accent, pointer arrow
 *
 * Renders a single tooltip at a time, positioned relative to a target anchor.
 * Each tooltip has a title, body text, a directional pointer arrow, and
 * auto-dismisses after a configurable duration. Clicking anywhere dismisses early.
 *
 * Tooltip definitions live in Home.tsx and are triggered by the focus entry timeline.
 */
import { useEffect, useRef, useState } from "react";
import type { ReactNode } from "react";
import { X } from "lucide-react";

export interface TooltipDef {
  id: string;
  title: string;
  body: ReactNode;
  /** Which anchor element to point at */
  anchor: "chat-input" | "horizon-ai-header" | "agent-exchange" | "camera-tools-panel";
  /** Which side of the anchor the tooltip appears on */
  side: "top" | "bottom" | "right" | "left";
  /** Auto-dismiss after ms (default 7000) */
  duration?: number;
}

interface TooltipNarrativeProps {
  /** The currently active tooltip to show, or null to hide */
  active: TooltipDef | null;
  onDismiss: () => void;
}

// Arrow dimensions
const ARROW_SIZE = 10;
const PANEL_OFFSET = 16; // gap between arrow tip and anchor edge

export default function TooltipNarrative({
  active,
  onDismiss,
}: TooltipNarrativeProps) {
  const [visible, setVisible] = useState(false);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);
  const [arrowPos, setArrowPos] = useState<{
    side: "top" | "bottom" | "left" | "right";
    offset: number;
  } | null>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Anchor selector map
  const anchorSelectors: Record<TooltipDef["anchor"], string> = {
    "chat-input": "[data-tooltip-anchor='chat-input']",
    "horizon-ai-header": "[data-tooltip-anchor='horizon-ai-header']",
    "agent-exchange": "[data-tooltip-anchor='agent-exchange']",
    "camera-tools-panel": "[data-tooltip-anchor='camera-tools-panel']",
  };

  const computePosition = (anchor: TooltipDef["anchor"], side: TooltipDef["side"]) => {
    const selector = anchorSelectors[anchor];
    const el = document.querySelector(selector) as HTMLElement | null;
    if (!el) return;

    const rect = el.getBoundingClientRect();
    const TOOLTIP_W = 280;
    const TOOLTIP_H = 120; // approximate

    let top = 0;
    let left = 0;
    let arrowSide: "top" | "bottom" | "left" | "right" = "top";
    let arrowOffset = 0;

    switch (side) {
      case "bottom":
        // Tooltip appears below the anchor
        top = rect.bottom + PANEL_OFFSET;
        left = rect.left + rect.width / 2 - TOOLTIP_W / 2;
        arrowSide = "top";
        arrowOffset = TOOLTIP_W / 2;
        break;
      case "top":
        // Tooltip appears above the anchor
        top = rect.top - TOOLTIP_H - PANEL_OFFSET;
        left = rect.left + rect.width / 2 - TOOLTIP_W / 2;
        arrowSide = "bottom";
        arrowOffset = TOOLTIP_W / 2;
        break;
      case "right":
        // Tooltip appears to the right of the anchor
        top = rect.top + rect.height / 2 - TOOLTIP_H / 2;
        left = rect.right + PANEL_OFFSET;
        arrowSide = "left";
        arrowOffset = TOOLTIP_H / 2;
        break;
      case "left":
        // Tooltip appears to the left of the anchor
        top = rect.top + rect.height / 2 - TOOLTIP_H / 2;
        left = rect.left - TOOLTIP_W - PANEL_OFFSET;
        arrowSide = "right";
        arrowOffset = TOOLTIP_H / 2;
        break;
    }

    // Clamp to viewport
    left = Math.max(12, Math.min(left, window.innerWidth - TOOLTIP_W - 12));
    top = Math.max(12, Math.min(top, window.innerHeight - TOOLTIP_H - 12));

    setPos({ top, left });
    setArrowPos({ side: arrowSide, offset: arrowOffset });
  };

  useEffect(() => {
    if (!active) {
      setVisible(false);
      setPos(null);
      return;
    }

    // Small delay to let DOM settle after anchor appears
    const posTimeout = setTimeout(() => {
      computePosition(active.anchor, active.side);
      setVisible(true);
    }, 80);

    // No auto-dismiss timer — tooltips are dismissed by the parent when the next event fires

    return () => {
      clearTimeout(posTimeout);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active]);

  if (!active || !pos) return null;

  // Arrow style
  const arrowStyle = (): React.CSSProperties => {
    const base: React.CSSProperties = {
      position: "absolute",
      width: 0,
      height: 0,
      pointerEvents: "none",
    };
    const color = "white";
    const shadowColor = "rgba(0,0,0,0.10)";
    switch (arrowPos?.side) {
      case "top":
        return {
          ...base,
          top: -ARROW_SIZE,
          left: (arrowPos?.offset ?? 0) - ARROW_SIZE,
          borderLeft: `${ARROW_SIZE}px solid transparent`,
          borderRight: `${ARROW_SIZE}px solid transparent`,
          borderBottom: `${ARROW_SIZE}px solid ${color}`,
          filter: `drop-shadow(0 -2px 2px ${shadowColor})`,
        };
      case "bottom":
        return {
          ...base,
          bottom: -ARROW_SIZE,
          left: (arrowPos?.offset ?? 0) - ARROW_SIZE,
          borderLeft: `${ARROW_SIZE}px solid transparent`,
          borderRight: `${ARROW_SIZE}px solid transparent`,
          borderTop: `${ARROW_SIZE}px solid ${color}`,
          filter: `drop-shadow(0 2px 2px ${shadowColor})`,
        };
      case "left":
        return {
          ...base,
          left: -ARROW_SIZE,
          top: (arrowPos?.offset ?? 0) - ARROW_SIZE,
          borderTop: `${ARROW_SIZE}px solid transparent`,
          borderBottom: `${ARROW_SIZE}px solid transparent`,
          borderRight: `${ARROW_SIZE}px solid ${color}`,
          filter: `drop-shadow(-2px 0 2px ${shadowColor})`,
        };
      case "right":
        return {
          ...base,
          right: -ARROW_SIZE,
          top: (arrowPos?.offset ?? 0) - ARROW_SIZE,
          borderTop: `${ARROW_SIZE}px solid transparent`,
          borderBottom: `${ARROW_SIZE}px solid transparent`,
          borderLeft: `${ARROW_SIZE}px solid ${color}`,
          filter: `drop-shadow(2px 0 2px ${shadowColor})`,
        };
      default:
        return base;
    }
  };

  return (
    <div
      className="fixed inset-0 z-[200] pointer-events-none"
    >
      {/* No full-screen overlay — tooltip card only captures its own pointer events */}

      {/* Tooltip card */}
      <div
        ref={tooltipRef}
        className="absolute transition-all duration-300"
        style={{
          top: pos.top,
          left: pos.left,
          width: active.id === "focusedState" ? 340 : 280,
          opacity: visible ? 1 : 0,
          transform: visible ? "translateY(0) scale(1)" : "translateY(6px) scale(0.97)",
          backgroundColor: "white",
          borderRadius: 12,
          boxShadow:
            "0 4px 16px rgba(0,0,0,0.12), 0 1px 4px rgba(0,0,0,0.06), 0 0 0 1px rgba(0,0,0,0.05)",
          border: "1px solid #E4E6EB",
          pointerEvents: "auto",
          fontFamily: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Arrow */}
        {arrowPos && <div style={arrowStyle()} />}

        {/* Top accent bar */}
        <div
          style={{
            height: 3,
            borderRadius: "12px 12px 0 0",
            background: "linear-gradient(90deg, #0064E0 0%, #338FFF 100%)",
          }}
        />

        {/* Content */}
        <div className="px-4 pt-3 pb-3.5">
          <div className="flex items-start justify-between gap-2 mb-1.5">
            {/* Step indicator + title */}
            <div className="flex items-center gap-2">
              <div
                className="w-1.5 h-1.5 rounded-full shrink-0 mt-0.5"
                style={{ backgroundColor: "#0064E0" }}
              />
              <span
                className="text-[11px] font-bold uppercase tracking-wider"
                style={{ color: "#0064E0" }}
              >
                {active.title}
              </span>
            </div>
            <button
              onClick={onDismiss}
              className="shrink-0 p-0.5 rounded hover:bg-accent/50 transition-colors"
              style={{ marginTop: -1 }}
            >
              <X className="w-3 h-3 text-muted-foreground" />
            </button>
          </div>
          <div
            className="text-[13px] leading-relaxed"
            style={{ color: "#65676B" }}
          >
            {active.body}
          </div>
        </div>

      </div>
    </div>
  );
}
