/*
 * CameraToolsPanel — Right-side floating panel with camera specialist tools
 * Design: Warm Studio — white card, warm shadow, slides in from right on focus mode
 * 
 * Features:
 * - Dynamic tool set from the tool engine (context-sensitive)
 * - Lock/unlock padlock on each tool (locked tools survive regeneration)
 * - Skeleton loading animation for tools being "built"
 * - Info tooltip (i) button on every tool label for non-technical users
 * - Pop-out button for device preview
 * - All tool components: preset, distance, curve, fov, useView, pip,
 *   damping, lookAhead, cameraShake, dof, letterbox, dollySpeed, blendTransitions
 */
import { useState, useRef, useEffect, useCallback, forwardRef } from "react";
import {
  Camera,
  Eye,
  Crosshair,
  Bot,
  ChevronDown,
  Smartphone,
  RotateCw,
  Lock,
  Unlock,
  Gauge,
  ArrowRight,
  Vibrate,
  Aperture,
  Film,
  MoveHorizontal,
  Blend,
  Info,
  ExternalLink,
} from "lucide-react";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
} from "@/components/ui/tooltip";
import type { Orientation } from "./ThreeScene";
import { type ToolId, FIXED_TOOLS, TOOL_REGISTRY } from "@/lib/toolEngine";

// Re-export ToolId for backward compatibility
export type { ToolId } from "@/lib/toolEngine";

/** Info button — shows a tooltip with plain-English explanation */
function InfoButton({ toolId }: { toolId: ToolId }) {
  const manifest = TOOL_REGISTRY.find((t) => t.id === toolId);
  if (!manifest?.tooltip) return null;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          className="p-0.5 rounded-full transition-colors hover:bg-black/5"
          onClick={(e) => e.stopPropagation()}
        >
          <Info className="w-3 h-3" style={{ color: "#C4BAA8" }} />
        </button>
      </TooltipTrigger>
      <TooltipContent
        side="left"
        sideOffset={8}
        className="max-w-[220px] text-[11px] leading-relaxed"
      >
        {manifest.tooltip}
      </TooltipContent>
    </Tooltip>
  );
}

interface CameraToolsPanelProps {
  visible: boolean;
  distance: number;
  fov: number;
  onDistanceChange: (value: number) => void;
  onFovChange: (value: number) => void;
  onUseCurrentView?: () => void;
  pipCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  onTestMode?: () => void;
  isTestMode?: boolean;
  orientation?: Orientation;
  onOrientationChange?: (orientation: Orientation) => void;
  builtTools?: Set<ToolId>;
  isBuilding?: boolean;
  curvePoints?: [number, number, number, number];
  onCurveChange?: (points: [number, number, number, number]) => void;
  toolOrder?: ToolId[];
  lockedTools?: Set<ToolId>;
  onToggleLock?: (toolId: ToolId) => void;
  damping?: number;
  onDampingChange?: (value: number) => void;
  lookAhead?: number;
  onLookAheadChange?: (value: number) => void;
  shakeIntensity?: number;
  onShakeIntensityChange?: (value: number) => void;
  shakeFrequency?: number;
  onShakeFrequencyChange?: (value: number) => void;
  dofFocusDistance?: number;
  onDofFocusDistanceChange?: (value: number) => void;
  dofAperture?: number;
  onDofApertureChange?: (value: number) => void;
  letterboxMode?: string;
  onLetterboxChange?: (mode: string) => void;
  dollySpeed?: number;
  onDollySpeedChange?: (value: number) => void;
  blendMode?: string;
  onBlendModeChange?: (mode: string) => void;
  cameraAngle?: number;
  onCameraAngleChange?: (value: number) => void;
}

// Resolution constants matching ThreeScene
function getResolution(orientation: Orientation) {
  if (orientation === "portrait") return { w: 180, h: 400 };
  return { w: 400, h: 180 };
}

function getPipDisplaySize(orientation: Orientation) {
  const panelContentWidth = 248;
  if (orientation === "landscape") {
    return { width: panelContentWidth, height: Math.round((panelContentWidth * 9) / 20) };
  }
  const targetHeight = 280;
  const targetWidth = Math.round((targetHeight * 9) / 20);
  return { width: targetWidth, height: targetHeight };
}

/** Pulsing skeleton placeholder for a tool being "built" */
function ToolSkeleton({ height = 72 }: { height?: number }) {
  return (
    <div className="px-4 py-3" style={{ borderBottom: "1px solid #F0EBE3" }}>
      <div className="space-y-2">
        <div
          className="h-3 rounded-md animate-pulse"
          style={{
            width: "40%",
            background: "linear-gradient(90deg, #EDE8DF 25%, #F5F0E8 50%, #EDE8DF 75%)",
            backgroundSize: "200% 100%",
            animation: "shimmer 1.5s ease-in-out infinite",
          }}
        />
        <div
          className="rounded-lg animate-pulse"
          style={{
            height: height - 24,
            background: "linear-gradient(90deg, #EDE8DF 25%, #F5F0E8 50%, #EDE8DF 75%)",
            backgroundSize: "200% 100%",
            animation: "shimmer 1.5s ease-in-out infinite 0.2s",
          }}
        />
      </div>
    </div>
  );
}

/** Lock button for each tool */
function LockButton({ locked, onToggle }: { locked: boolean; onToggle: () => void }) {
  return (
    <button
      onClick={(e) => { e.stopPropagation(); onToggle(); }}
      className="p-1 rounded transition-all hover:bg-black/5"
      title={locked ? "Unlock tool (allow replacement)" : "Lock tool (prevent replacement)"}
    >
      {locked ? (
        <Lock className="w-3 h-3" style={{ color: "#5B5FC7" }} />
      ) : (
        <Unlock className="w-3 h-3" style={{ color: "#C4BAA8" }} />
      )}
    </button>
  );
}

/** Wrapper that animates a tool appearing from skeleton */
function ToolSlot({
  toolId,
  builtTools,
  isBuilding,
  skeletonHeight,
  locked,
  onToggleLock,
  children,
}: {
  toolId: ToolId;
  builtTools: Set<ToolId>;
  isBuilding: boolean;
  skeletonHeight?: number;
  locked: boolean;
  onToggleLock?: () => void;
  children: React.ReactNode;
}) {
  const isBuilt = builtTools.has(toolId);

  // Show skeleton while building and not yet built
  if (isBuilding && !isBuilt) {
    return <ToolSkeleton height={skeletonHeight} />;
  }

  // Hide entirely if not built and not currently building (pre-build state)
  if (!isBuilt && !isBuilding) {
    return null;
  }

  return (
    <div
      className={isBuilding ? "animate-in fade-in zoom-in-95 duration-400" : ""}
      style={{
        position: "relative",
        borderLeft: locked ? "2px solid rgba(91,95,199,0.3)" : "2px solid transparent",
      }}
    >
      {onToggleLock && (
        <div className="absolute top-2.5 right-2.5 z-10">
          <LockButton locked={locked} onToggle={onToggleLock} />
        </div>
      )}
      {children}
    </div>
  );
}

const DEFAULT_TOOL_ORDER: ToolId[] = [
  "preset", "distance", "curve", "fov", "useView", "pip",
];

const CameraToolsPanel = forwardRef<HTMLDivElement, CameraToolsPanelProps>(
  function CameraToolsPanel(
    {
      visible,
      distance,
      fov,
      onDistanceChange,
      onFovChange,
      onUseCurrentView,
      pipCanvasRef,
      onTestMode,
      isTestMode = false,
      orientation = "landscape",
      onOrientationChange,
      builtTools: builtToolsProp,
      isBuilding = false,
      curvePoints = [0.25, 0.1, 0.25, 1.0],
      onCurveChange,
      toolOrder = DEFAULT_TOOL_ORDER,
      lockedTools: lockedToolsProp,
      onToggleLock,
      damping = 0.5,
      onDampingChange,
      lookAhead = 0,
      onLookAheadChange,
      shakeIntensity = 0,
      onShakeIntensityChange,
      shakeFrequency = 10,
      onShakeFrequencyChange,
      dofFocusDistance = 10,
      onDofFocusDistanceChange,
      dofAperture = 0.5,
      onDofApertureChange,
      letterboxMode = "off",
      onLetterboxChange,
      dollySpeed: dollySpeedVal = 1,
      onDollySpeedChange,
      blendMode = "lerp",
      onBlendModeChange,
      cameraAngle = 50,
      onCameraAngleChange,
    },
    ref
  ) {
    // Default to empty set — tools are only shown after the agent exchange builds them
    const builtTools = builtToolsProp ?? new Set<ToolId>();
    const lockedTools = lockedToolsProp ?? new Set<ToolId>();

    const [preset, setPreset] = useState("follow");
    const [showPresets, setShowPresets] = useState(false);
    const curveCanvasRef = useRef<HTMLCanvasElement>(null);
    const draggingPoint = useRef<0 | 1 | null>(null);

    const presets = [
      { id: "follow", label: "Follow" },
      { id: "orbit", label: "Orbit" },
      { id: "fixed", label: "Fixed" },
      { id: "cinematic", label: "Cinematic" },
    ];

    const isLocked = (id: ToolId) => lockedTools.has(id);

    // ─── Curve Drawing ───
    const drawCurve = useCallback(() => {
      const canvas = curveCanvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const w = canvas.width;
      const h = canvas.height;
      ctx.clearRect(0, 0, w, h);

      ctx.strokeStyle = "#E8E0D4";
      ctx.lineWidth = 0.5;
      for (let i = 0; i <= 4; i++) {
        const x = (i / 4) * w;
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
        const y = (i / 4) * h;
        ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
      }

      const [cp1x, cp1y, cp2x, cp2y] = curvePoints;

      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(91,95,199,0.3)";
      ctx.lineWidth = 1;
      ctx.beginPath(); ctx.moveTo(0, h); ctx.lineTo(cp1x * w, h - cp1y * h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(cp2x * w, h - cp2y * h); ctx.stroke();
      ctx.setLineDash([]);

      ctx.strokeStyle = "#5B5FC7";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.bezierCurveTo(cp1x * w, h - cp1y * h, cp2x * w, h - cp2y * h, w, 0);
      ctx.stroke();

      const drawHandle = (x: number, y: number) => {
        ctx.fillStyle = "white";
        ctx.strokeStyle = "#5B5FC7";
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      };
      drawHandle(cp1x * w, h - cp1y * h);
      drawHandle(cp2x * w, h - cp2y * h);

      ctx.fillStyle = "#5B5FC7";
      ctx.beginPath(); ctx.arc(0, h, 3, 0, Math.PI * 2); ctx.fill();
      ctx.beginPath(); ctx.arc(w, 0, 3, 0, Math.PI * 2); ctx.fill();
    }, [curvePoints]);

    useEffect(() => {
      if (visible && builtTools.has("curve")) {
        const timer = setTimeout(drawCurve, 50);
        return () => clearTimeout(timer);
      }
    }, [visible, drawCurve, builtTools]);

    const handleCurvePointerDown = useCallback(
      (e: React.PointerEvent<HTMLCanvasElement>) => {
        const canvas = curveCanvasRef.current;
        if (!canvas || !onCurveChange) return;
        const rect = canvas.getBoundingClientRect();
        const mx = (e.clientX - rect.left) / rect.width;
        const my = 1 - (e.clientY - rect.top) / rect.height;
        const [cp1x, cp1y, cp2x, cp2y] = curvePoints;
        const d1 = Math.hypot(mx - cp1x, my - cp1y);
        const d2 = Math.hypot(mx - cp2x, my - cp2y);
        if (d1 < 0.08) {
          draggingPoint.current = 0;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        } else if (d2 < 0.08) {
          draggingPoint.current = 1;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
        }
      },
      [curvePoints, onCurveChange]
    );

    const handleCurvePointerMove = useCallback(
      (e: React.PointerEvent<HTMLCanvasElement>) => {
        if (draggingPoint.current === null || !onCurveChange) return;
        const canvas = curveCanvasRef.current;
        if (!canvas) return;
        const rect = canvas.getBoundingClientRect();
        const mx = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const my = Math.max(0, Math.min(1, 1 - (e.clientY - rect.top) / rect.height));
        const newPoints: [number, number, number, number] = [...curvePoints];
        if (draggingPoint.current === 0) { newPoints[0] = mx; newPoints[1] = my; }
        else { newPoints[2] = mx; newPoints[3] = my; }
        onCurveChange(newPoints);
      },
      [curvePoints, onCurveChange]
    );

    const handleCurvePointerUp = useCallback(() => { draggingPoint.current = null; }, []);

    const handleToggleOrientation = useCallback(() => {
      const next = orientation === "landscape" ? "portrait" : "landscape";
      onOrientationChange?.(next);
    }, [orientation, onOrientationChange]);

    const pipDisplay = getPipDisplaySize(orientation);
    const res = getResolution(orientation);

    // ─── Tool Label Helper ───
    // Renders a consistent label row with icon, text, and info tooltip
    const ToolLabel = ({ toolId, icon, label }: { toolId: ToolId; icon: React.ReactNode; label: string }) => (
      <div className="flex items-center gap-1.5">
        {icon}
        <span>{label}</span>
        <InfoButton toolId={toolId} />
      </div>
    );

    // ─── Tool Renderers ───

    const renderPreset = () => (
      <div
        className="px-4 py-3" style={{ borderBottom: "1px solid #E4E6EB" }}>
        <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide mb-2 flex items-center gap-1.5">
          <ToolLabel toolId="preset" icon={<Eye className="w-3 h-3" style={{ color: "#0064E0" }} />} label="Camera Preset" />
        </label>
        <button
          onClick={() => setShowPresets(!showPresets)}
          className="w-full flex items-center justify-between px-3 py-2 rounded-lg text-sm transition-all"
          style={{ backgroundColor: "#F0F2F5", border: "1px solid #E4E6EB", color: "#050505" }}        >
          <div className="flex items-center gap-2">
            <Eye className="w-3.5 h-3.5" style={{ color: "#0064E0" }} />
            {presets.find((p) => p.id === preset)?.label}
          </div>
          <ChevronDown
            className="w-3.5 h-3.5 text-muted-foreground transition-transform"
            style={{ transform: showPresets ? "rotate(180deg)" : "rotate(0deg)" }}
          />
        </button>
        {showPresets && (
          <div className="mt-1 rounded-lg overflow-hidden" style={{ border: "1px solid #E4E6EB", backgroundColor: "white" }}>
            {presets.map((p) => (
              <button
                key={p.id}
                onClick={() => { setPreset(p.id); setShowPresets(false); }}
                className="w-full text-left px-3 py-2 text-sm transition-all hover:bg-accent"
                style={{ color: p.id === preset ? "#0064E0" : "#050505", fontWeight: p.id === preset ? 600 : 400 }}
              >
                {p.label}
              </button>
            ))}
          </div>
        )}
      </div>
    );

    const renderDistance = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #E4E6EB" }}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <ToolLabel toolId="distance" icon={null} label="Follow Distance" />
          </label>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded" style={{ backgroundColor: "#F0F2F5", color: "#0064E0" }}>
            {distance.toFixed(1)}m
          </span>
        </div>
        <input type="range" min="2" max="20" step="0.5" value={distance} onChange={(e) => onDistanceChange(parseFloat(e.target.value))} className="w-full accent-[#0064E0]" style={{ height: 4 }} />
        <div className="flex justify-between mt-1">
          <span className="text-[9px] text-muted-foreground">2m</span>
          <span className="text-[9px] text-muted-foreground">20m</span>
        </div>
      </div>
    );

    const renderCurve = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #E4E6EB" }}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <ToolLabel toolId="curve" icon={null} label="Follow Easing" />
          </label>
          <span className="text-[9px] font-mono px-1.5 py-0.5 rounded" style={{ backgroundColor: "#F0F2F5", color: "#65676B" }}>
            cubic-bezier({curvePoints.map((v) => v.toFixed(2)).join(", ")})
          </span>
        </div>
        <div className="rounded-lg overflow-hidden" style={{ backgroundColor: "#F0F2F5", border: "1px solid #E4E6EB", height: 80, cursor: "pointer" }}>
          <canvas
            ref={curveCanvasRef} width={248} height={80}
            className="w-full h-full" style={{ touchAction: "none" }}
            onPointerDown={handleCurvePointerDown}
            onPointerMove={handleCurvePointerMove}
            onPointerUp={handleCurvePointerUp}
            onPointerCancel={handleCurvePointerUp}
          />
        </div>
        <p className="text-[9px] text-muted-foreground mt-1">Drag control points to adjust camera follow easing</p>
      </div>
    );

    const renderFov = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <ToolLabel toolId="fov" icon={null} label="Field of View" />
          </label>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#5B5FC7", fontFamily: "'JetBrains Mono', monospace" }}>
            {fov}°
          </span>
        </div>
        <input type="range" min="30" max="120" step="1" value={fov} onChange={(e) => onFovChange(parseInt(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
        <div className="flex justify-between mt-1">
          <span className="text-[9px] text-muted-foreground">30° Tele</span>
          <span className="text-[9px] text-muted-foreground">120° Wide</span>
        </div>
      </div>
    );

    const renderUseView = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <div className="flex items-center justify-end mb-1">
          <InfoButton toolId="useView" />
        </div>
        <button
          onClick={onUseCurrentView}
          className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-lg text-sm font-medium transition-all hover:brightness-95 active:scale-[0.98]"
          style={{ backgroundColor: "rgba(91,95,199,0.08)", color: "#5B5FC7", fontFamily: "'DM Sans', sans-serif" }}
        >
          <Crosshair className="w-4 h-4" />
          Use Current View as Camera
        </button>
        <p className="text-[10px] text-muted-foreground mt-1.5 text-center">Sets editor viewport as game camera</p>
      </div>
    );

    const renderPip = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <ToolLabel toolId="pip" icon={null} label="Game Camera Preview" />
          </label>
          <div className="flex items-center gap-1.5">
            <button
              onClick={handleToggleOrientation}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium transition-all"
              style={{ backgroundColor: "#F5F2ED", color: "#8B7765" }}
              title={`Switch to ${orientation === "landscape" ? "portrait" : "landscape"}`}
            >
              <RotateCw className="w-3 h-3" />
              <span className="uppercase text-[8px] tracking-wider">{orientation === "landscape" ? "20:9" : "9:20"}</span>
            </button>
            <button
              onClick={onTestMode}
              className="flex items-center gap-1 px-2 py-1 rounded-md text-[10px] font-medium transition-all"
              style={{
                backgroundColor: isTestMode ? "rgba(91,95,199,0.15)" : "#F5F2ED",
                color: isTestMode ? "#5B5FC7" : "#8B7765",
              }}
              title={isTestMode ? "Dock preview" : "Pop out to floating device preview"}
            >
              <ExternalLink className="w-3 h-3" />
              <span className="text-[8px] uppercase tracking-wider">{isTestMode ? "Dock" : "Pop-out"}</span>
            </button>
          </div>
        </div>
        <div
          className="rounded-lg overflow-hidden mx-auto"
          style={{ backgroundColor: "#1a1a1a", width: pipDisplay.width, height: pipDisplay.height, border: "1px solid #E8E0D4" }}
        >
          <canvas ref={pipCanvasRef} width={res.w} height={res.h} className="w-full h-full" style={{ imageRendering: "auto" }} />
        </div>
        <p className="text-[9px] text-muted-foreground mt-1.5 text-center">Live game camera &bull; {res.w}&times;{res.h}</p>
      </div>
    );

    // ─── Feel/Polish Tool Renderers ───

    const renderDamping = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <ToolLabel toolId="damping" icon={<Gauge className="w-3 h-3" style={{ color: "#5B5FC7" }} />} label="Camera Damping" />
          </label>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#5B5FC7", fontFamily: "'JetBrains Mono', monospace" }}>
            {damping.toFixed(2)}
          </span>
        </div>
        <input type="range" min="0.01" max="1" step="0.01" value={damping} onChange={(e) => onDampingChange?.(parseFloat(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
        <div className="flex justify-between mt-1">
          <span className="text-[9px] text-muted-foreground">Snappy</span>
          <span className="text-[9px] text-muted-foreground">Smooth</span>
        </div>
      </div>
    );

    const renderLookAhead = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <ToolLabel toolId="lookAhead" icon={<ArrowRight className="w-3 h-3" style={{ color: "#5B5FC7" }} />} label="Look-Ahead" />
          </label>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#5B5FC7", fontFamily: "'JetBrains Mono', monospace" }}>
            {lookAhead.toFixed(1)}m
          </span>
        </div>
        <input type="range" min="0" max="5" step="0.1" value={lookAhead} onChange={(e) => onLookAheadChange?.(parseFloat(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
        <div className="flex justify-between mt-1">
          <span className="text-[9px] text-muted-foreground">0m (centered)</span>
          <span className="text-[9px] text-muted-foreground">5m (leading)</span>
        </div>
      </div>
    );

    const renderCameraShake = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
          <ToolLabel toolId="cameraShake" icon={<Vibrate className="w-3 h-3" style={{ color: "#5B5FC7" }} />} label="Camera Shake" />
        </label>
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground">Intensity</span>
              <span className="text-[10px] font-mono px-1 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#8B7765", fontFamily: "'JetBrains Mono', monospace" }}>
                {shakeIntensity.toFixed(2)}
              </span>
            </div>
            <input type="range" min="0" max="1" step="0.01" value={shakeIntensity} onChange={(e) => onShakeIntensityChange?.(parseFloat(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground">Frequency</span>
              <span className="text-[10px] font-mono px-1 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#8B7765", fontFamily: "'JetBrains Mono', monospace" }}>
                {shakeFrequency}Hz
              </span>
            </div>
            <input type="range" min="1" max="30" step="1" value={shakeFrequency} onChange={(e) => onShakeFrequencyChange?.(parseInt(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
          </div>
        </div>
      </div>
    );

    // ─── Cinematic Tool Renderers ───

    const renderDof = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
          <ToolLabel toolId="dof" icon={<Aperture className="w-3 h-3" style={{ color: "#5B5FC7" }} />} label="Depth of Field" />
        </label>
        <div className="space-y-2">
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground">Focus Distance</span>
              <span className="text-[10px] font-mono px-1 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#8B7765", fontFamily: "'JetBrains Mono', monospace" }}>
                {dofFocusDistance.toFixed(1)}m
              </span>
            </div>
            <input type="range" min="1" max="50" step="0.5" value={dofFocusDistance} onChange={(e) => onDofFocusDistanceChange?.(parseFloat(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
          </div>
          <div>
            <div className="flex items-center justify-between mb-1">
              <span className="text-[10px] text-muted-foreground">Aperture (Blur)</span>
              <span className="text-[10px] font-mono px-1 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#8B7765", fontFamily: "'JetBrains Mono', monospace" }}>
                f/{dofAperture.toFixed(1)}
              </span>
            </div>
            <input type="range" min="0.1" max="2" step="0.1" value={dofAperture} onChange={(e) => onDofApertureChange?.(parseFloat(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
          </div>
        </div>
      </div>
    );

    const renderLetterbox = () => {
      const modes = [
        { id: "off", label: "Off" },
        { id: "1.85", label: "1.85:1" },
        { id: "2.35", label: "2.35:1" },
      ];
      return (
        <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <ToolLabel toolId="letterbox" icon={<Film className="w-3 h-3" style={{ color: "#5B5FC7" }} />} label="Letterbox" />
          </label>
          <div className="flex gap-1.5">
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => onLetterboxChange?.(m.id)}
                className="flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition-all text-center"
                style={{
                  backgroundColor: letterboxMode === m.id ? "rgba(91,95,199,0.12)" : "#FAF8F5",
                  color: letterboxMode === m.id ? "#5B5FC7" : "#8B7765",
                  border: `1px solid ${letterboxMode === m.id ? "rgba(91,95,199,0.3)" : "#E8E0D4"}`,
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
        </div>
      );
    };

    const renderDollySpeed = () => (
      <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
        <div className="flex items-center justify-between mb-2">
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5">
            <ToolLabel toolId="dollySpeed" icon={<MoveHorizontal className="w-3 h-3" style={{ color: "#5B5FC7" }} />} label="Dolly Speed" />
          </label>
          <span className="text-[11px] font-mono px-1.5 py-0.5 rounded" style={{ backgroundColor: "#FAF8F5", color: "#5B5FC7", fontFamily: "'JetBrains Mono', monospace" }}>
            {dollySpeedVal.toFixed(1)}&times;
          </span>
        </div>
        <input type="range" min="0.1" max="5" step="0.1" value={dollySpeedVal} onChange={(e) => onDollySpeedChange?.(parseFloat(e.target.value))} className="w-full accent-[#5B5FC7]" style={{ height: 4 }} />
        <div className="flex justify-between mt-1">
          <span className="text-[9px] text-muted-foreground">0.1&times; Slow</span>
          <span className="text-[9px] text-muted-foreground">5&times; Fast</span>
        </div>
      </div>
    );

    const renderBlendTransitions = () => {
      const modes = [
        { id: "cut", label: "Cut" },
        { id: "lerp", label: "Lerp" },
        { id: "ease", label: "Ease" },
      ];
      return (
        <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <ToolLabel toolId="blendTransitions" icon={<Blend className="w-3 h-3" style={{ color: "#5B5FC7" }} />} label="Blend Transitions" />
          </label>
          <div className="flex gap-1.5">
            {modes.map((m) => (
              <button
                key={m.id}
                onClick={() => onBlendModeChange?.(m.id)}
                className="flex-1 px-2 py-1.5 rounded-md text-[11px] font-medium transition-all text-center"
                style={{
                  backgroundColor: blendMode === m.id ? "rgba(91,95,199,0.12)" : "#FAF8F5",
                  color: blendMode === m.id ? "#5B5FC7" : "#8B7765",
                  border: `1px solid ${blendMode === m.id ? "rgba(91,95,199,0.3)" : "#E8E0D4"}`,
                }}
              >
                {m.label}
              </button>
            ))}
          </div>
          <p className="text-[9px] text-muted-foreground mt-1.5 text-center">How camera transitions between positions</p>
        </div>
      );
    };

    // ─── Camera Angle Renderer ───
    const renderCameraAngle = () => {
      const angleVal = cameraAngle ?? 50;
      const minAngle = 30;
      const maxAngle = 70;
      const pct = (angleVal - minAngle) / (maxAngle - minAngle);
      return (
        <div className="px-4 py-3 pr-8" style={{ borderBottom: "1px solid #F0EBE3" }}>
          <label className="text-[11px] font-medium text-muted-foreground uppercase tracking-wide flex items-center gap-1.5 mb-2">
            <ToolLabel toolId="cameraAngle" icon={<Eye className="w-3 h-3" style={{ color: "#0064E0" }} />} label="Camera Angle" />
          </label>
          <div className="flex items-center gap-3">
            <span className="text-[10px] text-muted-foreground w-12 text-right">Cinematic</span>
            <div className="relative flex-1 h-5 flex items-center">
              <div className="absolute inset-x-0 h-1 rounded-full" style={{ backgroundColor: "#E8E0D4" }} />
              <div className="absolute left-0 h-1 rounded-full" style={{ backgroundColor: "#0064E0", width: `${pct * 100}%` }} />
              <input
                type="range"
                min={minAngle}
                max={maxAngle}
                step={1}
                value={angleVal}
                onChange={(e) => onCameraAngleChange?.(Number(e.target.value))}
                className="absolute inset-0 w-full opacity-0 cursor-pointer h-5"
              />
              <div
                className="absolute w-3.5 h-3.5 rounded-full border-2 shadow-sm"
                style={{
                  left: `calc(${pct * 100}% - 7px)`,
                  backgroundColor: "white",
                  borderColor: "#0064E0",
                }}
              />
            </div>
            <span className="text-[10px] text-muted-foreground w-12">Top-down</span>
          </div>
          <p className="text-[10px] text-center mt-1.5" style={{ color: "#8B7765" }}>{angleVal}° pitch</p>
        </div>
      );
    };

    // ─── Tool Renderer Map ───
    const toolRenderers: Record<ToolId, () => React.ReactNode> = {
      preset: renderPreset,
      distance: renderDistance,
      curve: renderCurve,
      fov: renderFov,
      useView: renderUseView,
      pip: renderPip,
      damping: renderDamping,
      lookAhead: renderLookAhead,
      cameraShake: renderCameraShake,
      dof: renderDof,
      letterbox: renderLetterbox,
      dollySpeed: renderDollySpeed,
      blendTransitions: renderBlendTransitions,
      cameraAngle: renderCameraAngle,
    };

    const skeletonHeights: Record<ToolId, number> = {
      preset: 72, distance: 80, curve: 100, fov: 80, useView: 64, pip: 140,
      damping: 80, lookAhead: 80, cameraShake: 90, dof: 90,
      letterbox: 64, dollySpeed: 80, blendTransitions: 64, cameraAngle: 80,
    };

    return (
      <div
        ref={ref}
        data-tooltip-anchor="camera-tools-panel"
        className="absolute right-4 z-20 transition-all duration-500 ease-out"
        style={{
          top: 56,
          width: 280,
          opacity: visible ? 1 : 0,
          transform: visible ? "translateX(0)" : "translateX(120%)",
          pointerEvents: visible ? "auto" : "none",
        }}
      >
        <div
          className="rounded-2xl overflow-hidden"
          style={{ backgroundColor: "white", boxShadow: "0 4px 24px rgba(139,119,101,0.12), 0 1px 4px rgba(139,119,101,0.06)" }}
        >
          <div style={{ maxHeight: "calc(100vh - 72px)", overflowY: "auto" }}>
            {/* Header */}
            <div
              className="px-4 py-3 flex items-center gap-2 sticky top-0 z-10"
              style={{ borderBottom: "1px solid #E4E6EB", backgroundColor: "white" }}
            >
              <div className="w-6 h-6 rounded-md flex items-center justify-center" style={{ backgroundColor: "rgba(0,100,224,0.08)" }}>
                <Camera className="w-3.5 h-3.5" style={{ color: "#0064E0" }} />
              </div>
              <span className="text-sm font-semibold" style={{ color: "#050505" }}>
                Camera Tools
              </span>
              <div className="ml-auto flex items-center gap-1">
                <Bot className="w-3.5 h-3.5 text-muted-foreground" />
                <span className="text-[10px] text-muted-foreground">Specialist</span>
              </div>
            </div>

            {/* Fixed tools — always shown at top, no lock/skeleton */}
            {FIXED_TOOLS.map((toolId) => (
              <div key={`fixed-${toolId}`}>
                {toolRenderers[toolId]?.()}
              </div>
            ))}

            {/* Divider between fixed and procedural tools */}
            {toolOrder.length > 0 && (isBuilding || toolOrder.some(id => builtTools.has(id))) && (
              <div className="px-4 py-2" style={{ borderBottom: "1px solid #E4E6EB", backgroundColor: "rgba(0,100,224,0.03)" }}>
                <span className="text-[9px] font-medium uppercase tracking-widest" style={{ color: "#0064E0" }}>
                  {isBuilding ? "Building tools..." : "Generated Tools"}
                </span>
              </div>
            )}

            {/* Procedural tools — built dynamically with skeleton animation */}
            {toolOrder.map((toolId) => (
              <ToolSlot
                key={toolId}
                toolId={toolId}
                builtTools={builtTools}
                isBuilding={isBuilding}
                skeletonHeight={skeletonHeights[toolId]}
                locked={isLocked(toolId)}
                onToggleLock={onToggleLock ? () => onToggleLock(toolId) : undefined}
              >
                {toolRenderers[toolId]?.()}
              </ToolSlot>
            ))}
          </div>
        </div>
      </div>
    );
  }
);

export default CameraToolsPanel;
