/*
 * MobilePreview — Draggable floating phone-shaped game camera preview
 * Design: Warm Studio — dark phone bezel, non-blocking floating window
 * 
 * This is NOT a modal — the editor behind it remains fully interactive.
 * The window can be dragged by its title bar to reposition.
 * Supports portrait (9:20) and landscape (20:9) orientations.
 * Left-half drag on screen: moves the player character (virtual joystick)
 * Right-half drag on screen: orbits the camera around the player
 */
import { useRef, useCallback, useEffect, useState } from "react";
import { X, Move, RotateCcw, Smartphone, RotateCw, GripHorizontal } from "lucide-react";
import type { Orientation } from "./ThreeScene";

interface MobilePreviewProps {
  visible: boolean;
  onClose: () => void;
  fov: number;
  distance: number;
  onPlayerMove: (dx: number, dz: number) => void;
  onCameraOrbit: (deltaAngle: number) => void;
  pipCanvasRef: React.RefObject<HTMLCanvasElement | null>;
  orientation: Orientation;
  onOrientationChange: (orientation: Orientation) => void;
}

const BEZEL = 10;

// Phone frame dimensions based on orientation
function getPhoneDimensions(orientation: Orientation) {
  if (orientation === "portrait") {
    return {
      frameW: 220,
      frameH: 460,
      borderRadius: 28,
    };
  }
  return {
    frameW: 460,
    frameH: 220,
    borderRadius: 28,
  };
}

// Canvas resolution for the preview (matches render target)
function getCanvasResolution(orientation: Orientation) {
  if (orientation === "portrait") {
    return { w: 180 * 2, h: 400 * 2 };
  }
  return { w: 400 * 2, h: 180 * 2 };
}

export default function MobilePreview({
  visible,
  onClose,
  fov,
  distance,
  onPlayerMove,
  onCameraOrbit,
  pipCanvasRef,
  orientation,
  onOrientationChange,
}: MobilePreviewProps) {
  const previewCanvasRef = useRef<HTMLCanvasElement>(null);
  const leftDragging = useRef(false);
  const rightDragging = useRef(false);
  const lastPointerX = useRef(0);
  const animRef = useRef<number>(0);
  const screenRef = useRef<HTMLDivElement>(null);

  // Draggable window position
  const [windowPos, setWindowPos] = useState<{ x: number; y: number } | null>(null);
  const windowDragging = useRef(false);
  const windowDragOffset = useRef({ x: 0, y: 0 });
  const windowRef = useRef<HTMLDivElement>(null);

  // Joystick visual state
  const [leftJoystick, setLeftJoystick] = useState<{
    originX: number; originY: number; currentX: number; currentY: number;
  } | null>(null);
  const [rightJoystick, setRightJoystick] = useState<{
    originX: number; originY: number; currentX: number; currentY: number;
  } | null>(null);

  // Reset position when visibility changes or orientation changes
  useEffect(() => {
    if (visible) {
      setWindowPos(null); // will use default position
    }
  }, [visible]);

  // Copy PiP canvas content to the larger preview canvas each frame
  useEffect(() => {
    if (!visible) return;
    const draw = () => {
      const src = pipCanvasRef.current;
      const dst = previewCanvasRef.current;
      if (src && dst) {
        const ctx = dst.getContext("2d");
        if (ctx) {
          ctx.clearRect(0, 0, dst.width, dst.height);
          ctx.drawImage(src, 0, 0, dst.width, dst.height);
        }
      }
      animRef.current = requestAnimationFrame(draw);
    };
    animRef.current = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(animRef.current);
  }, [visible, pipCanvasRef]);

  // --- Window drag handlers (on title bar) ---
  const handleWindowDragStart = useCallback((e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    windowDragging.current = true;
    const el = windowRef.current;
    if (el) {
      const rect = el.getBoundingClientRect();
      windowDragOffset.current = {
        x: e.clientX - rect.left,
        y: e.clientY - rect.top,
      };
    }
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
  }, []);

  const handleWindowDragMove = useCallback((e: React.PointerEvent) => {
    if (!windowDragging.current) return;
    e.preventDefault();
    e.stopPropagation();
    const newX = e.clientX - windowDragOffset.current.x;
    const newY = e.clientY - windowDragOffset.current.y;
    setWindowPos({ x: newX, y: newY });
  }, []);

  const handleWindowDragEnd = useCallback((e: React.PointerEvent) => {
    e.stopPropagation();
    windowDragging.current = false;
  }, []);

  // --- Screen pointer handlers (joystick controls) ---
  const getScreenRelativePos = useCallback(
    (clientX: number, clientY: number) => {
      const el = screenRef.current;
      if (!el) return { x: 0, y: 0, isLeft: true };
      const rect = el.getBoundingClientRect();
      const x = clientX - rect.left;
      const y = clientY - rect.top;
      const isLeft = x < rect.width / 2;
      return { x, y, isLeft };
    },
    []
  );

  const leftOriginRef = useRef<{ x: number; y: number } | null>(null);

  const handlePointerDown = useCallback(
    (e: React.PointerEvent) => {
      e.preventDefault();
      e.stopPropagation();
      const { x, y, isLeft } = getScreenRelativePos(e.clientX, e.clientY);

      if (isLeft) {
        leftDragging.current = true;
        leftOriginRef.current = { x, y };
        setLeftJoystick({ originX: x, originY: y, currentX: x, currentY: y });
      } else {
        rightDragging.current = true;
        lastPointerX.current = e.clientX;
        setRightJoystick({ originX: x, originY: y, currentX: x, currentY: y });
      }
      (e.target as HTMLElement).setPointerCapture(e.pointerId);
    },
    [getScreenRelativePos]
  );

  const handlePointerMove = useCallback(
    (e: React.PointerEvent) => {
      const { x, y } = getScreenRelativePos(e.clientX, e.clientY);

      if (leftDragging.current && leftOriginRef.current) {
        setLeftJoystick((prev) =>
          prev ? { ...prev, currentX: x, currentY: y } : null
        );
        const dx = (x - leftOriginRef.current.x) / 50;
        const dz = (y - leftOriginRef.current.y) / 50;
        onPlayerMove(
          Math.max(-1, Math.min(1, dx)),
          Math.max(-1, Math.min(1, dz))
        );
      }

      if (rightDragging.current) {
        setRightJoystick((prev) =>
          prev ? { ...prev, currentX: x, currentY: y } : null
        );
        const deltaX = e.clientX - lastPointerX.current;
        lastPointerX.current = e.clientX;
        const deltaAngle = deltaX * 0.008;
        onCameraOrbit(deltaAngle);
      }
    },
    [getScreenRelativePos, onPlayerMove, onCameraOrbit]
  );

  const handlePointerUp = useCallback(
    (_e: React.PointerEvent) => {
      if (leftDragging.current) {
        onPlayerMove(0, 0);
      }
      leftDragging.current = false;
      rightDragging.current = false;
      leftOriginRef.current = null;
      setLeftJoystick(null);
      setRightJoystick(null);
    },
    [onPlayerMove]
  );

  if (!visible) return null;

  const dims = getPhoneDimensions(orientation);
  const canvasRes = getCanvasResolution(orientation);

  // Default position: bottom-centre of the viewport
  const defaultX = typeof window !== "undefined" ? (window.innerWidth - dims.frameW) / 2 : 400;
  const defaultY = typeof window !== "undefined" ? window.innerHeight - dims.frameH - 80 : 300;
  const posX = windowPos?.x ?? defaultX;
  const posY = windowPos?.y ?? defaultY;

  // Total window width including the title bar area
  const windowWidth = dims.frameW + 16; // 8px padding each side
  const titleBarHeight = 32;

  return (
    <div
      ref={windowRef}
      className="fixed z-30 animate-in slide-in-from-bottom-4 fade-in duration-300"
      style={{
        left: posX,
        top: posY,
        // Don't block pointer events on the rest of the page
        pointerEvents: "auto",
      }}
    >
      {/* Title bar — draggable handle */}
      <div
        className="flex items-center justify-between px-3 select-none"
        style={{
          width: windowWidth,
          height: titleBarHeight,
          backgroundColor: "white",
          borderTopLeftRadius: 12,
          borderTopRightRadius: 12,
          border: "1px solid #E4E6EB",
          borderBottom: "none",
          cursor: "grab",
          touchAction: "none",
        }}
        onPointerDown={handleWindowDragStart}
        onPointerMove={handleWindowDragMove}
        onPointerUp={handleWindowDragEnd}
        onPointerCancel={handleWindowDragEnd}
      >
        <div className="flex items-center gap-2">
          <GripHorizontal className="w-3.5 h-3.5" style={{ color: "#65676B" }} />
          <span
            className="text-[10px] font-medium uppercase tracking-wider"
            style={{ color: "#050505" }}
          >
            Device Preview
          </span>
          <span
            className="text-[9px] font-mono px-1.5 py-0.5 rounded"
            style={{
              backgroundColor: "#F0F2F5",
              color: "#65676B",
            }}
          >
            {orientation === "landscape" ? "20:9" : "9:20"}
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          {/* Orientation toggle */}
          <button
            onClick={() =>
              onOrientationChange(orientation === "landscape" ? "portrait" : "landscape")
            }
            className="w-6 h-6 rounded-md flex items-center justify-center transition-all hover:bg-black/5"
            title={`Switch to ${orientation === "landscape" ? "portrait" : "landscape"}`}
          >
            <RotateCw className="w-3 h-3" style={{ color: "#65676B" }} />
          </button>
          {/* Close */}
          <button
            onClick={onClose}
            className="w-6 h-6 rounded-md flex items-center justify-center transition-all hover:bg-black/5"
          >
            <X className="w-3 h-3" style={{ color: "#65676B" }} />
          </button>
        </div>
      </div>

      {/* Phone frame body */}
      <div
        className="relative flex items-center justify-center"
        style={{
          width: windowWidth,
          backgroundColor: "#1C1C1E",
          borderBottomLeftRadius: 12,
          borderBottomRightRadius: 12,
          border: "1px solid #E4E6EB",
          borderTop: "none",
          paddingBottom: 8,
          paddingLeft: 8,
          paddingRight: 8,
          boxShadow:
            "0 4px 20px rgba(0,0,0,0.15), 0 2px 8px rgba(0,0,0,0.08)",
        }}
      >
        <div
          className="relative"
          style={{
            width: dims.frameW,
            height: dims.frameH,
            borderRadius: dims.borderRadius,
            backgroundColor: "#1C1C1E",
            padding: BEZEL,
            paddingTop: orientation === "portrait" ? BEZEL + 20 : BEZEL,
            paddingLeft: orientation === "landscape" ? BEZEL + 20 : BEZEL,
            transition: "width 0.3s ease, height 0.3s ease",
          }}
        >
          {/* Notch / dynamic island */}
          {orientation === "portrait" ? (
            <div
              className="absolute top-2.5 left-1/2 -translate-x-1/2"
              style={{
                width: 64,
                height: 18,
                borderRadius: 10,
                backgroundColor: "#0C0C0E",
              }}
            />
          ) : (
            <div
              className="absolute left-2.5 top-1/2 -translate-y-1/2"
              style={{
                width: 18,
                height: 64,
                borderRadius: 10,
                backgroundColor: "#0C0C0E",
              }}
            />
          )}

          {/* Screen area */}
          <div
            ref={screenRef}
            className="relative w-full h-full overflow-hidden"
            style={{
              borderRadius: 18,
              backgroundColor: "#F5F0E8",
              touchAction: "none",
            }}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
          >
            {/* Game camera canvas */}
            <canvas
              ref={previewCanvasRef}
              width={canvasRes.w}
              height={canvasRes.h}
              className="absolute inset-0 w-full h-full"
              style={{ imageRendering: "auto" }}
            />

            {/* Centre divider line — always vertical (left/right split) */}
            <div
              className="absolute pointer-events-none"
              style={{
                top: 0,
                bottom: 0,
                left: "50%",
                width: 1,
                backgroundColor: "rgba(255,255,255,0.12)",
              }}
            />

            {/* Zone labels — always left/right split */}
            <div className="absolute top-2 left-0 right-0 flex pointer-events-none">
              <div className="flex-1 flex items-center justify-center gap-1">
                <Move className="w-2.5 h-2.5" style={{ color: "rgba(255,255,255,0.4)" }} />
                <span className="text-[8px] font-medium" style={{ color: "rgba(255,255,255,0.4)" }}>
                  MOVE
                </span>
              </div>
              <div className="flex-1 flex items-center justify-center gap-1">
                <RotateCcw className="w-2.5 h-2.5" style={{ color: "rgba(255,255,255,0.4)" }} />
                <span className="text-[8px] font-medium" style={{ color: "rgba(255,255,255,0.4)" }}>
                  LOOK
                </span>
              </div>
            </div>

            {/* Left joystick visual */}
            {leftJoystick && (
              <div className="absolute pointer-events-none" style={{ zIndex: 10 }}>
                <div
                  className="absolute"
                  style={{
                    left: leftJoystick.originX - 24,
                    top: leftJoystick.originY - 24,
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    border: "2px solid rgba(255,255,255,0.3)",
                    backgroundColor: "rgba(255,255,255,0.05)",
                  }}
                />
                <div
                  className="absolute"
                  style={{
                    left:
                      Math.max(
                        leftJoystick.originX - 16,
                        Math.min(leftJoystick.originX + 16, leftJoystick.currentX)
                      ) - 10,
                    top:
                      Math.max(
                        leftJoystick.originY - 16,
                        Math.min(leftJoystick.originY + 16, leftJoystick.currentY)
                      ) - 10,
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    backgroundColor: "rgba(255,255,255,0.5)",
                    boxShadow: "0 0 6px rgba(255,255,255,0.2)",
                  }}
                />
              </div>
            )}

            {/* Right joystick visual */}
            {rightJoystick && (
              <div className="absolute pointer-events-none" style={{ zIndex: 10 }}>
                <div
                  className="absolute"
                  style={{
                    left: rightJoystick.originX - 24,
                    top: rightJoystick.originY - 24,
                    width: 48,
                    height: 48,
                    borderRadius: "50%",
                    border: "2px solid rgba(255,255,255,0.3)",
                    backgroundColor: "rgba(255,255,255,0.05)",
                  }}
                />
                <div
                  className="absolute"
                  style={{
                    left:
                      Math.max(
                        rightJoystick.originX - 16,
                        Math.min(rightJoystick.originX + 16, rightJoystick.currentX)
                      ) - 10,
                    top:
                      Math.max(
                        rightJoystick.originY - 16,
                        Math.min(rightJoystick.originY + 16, rightJoystick.currentY)
                      ) - 10,
                    width: 20,
                    height: 20,
                    borderRadius: "50%",
                    backgroundColor: "rgba(255,255,255,0.5)",
                    boxShadow: "0 0 6px rgba(255,255,255,0.2)",
                  }}
                />
              </div>
            )}

            {/* HUD overlays */}
            <div className="absolute bottom-1.5 left-1.5 pointer-events-none">
              <div className="flex items-center gap-1">
                <div
                  className="w-1 h-1 rounded-full animate-pulse"
                  style={{ backgroundColor: "#E02020" }}
                />
                <span className="text-[8px] font-medium" style={{ color: "rgba(255,255,255,0.7)" }}>
                  LIVE
                </span>
              </div>
            </div>
            <div className="absolute bottom-1.5 right-1.5 pointer-events-none">
              <span
                className="text-[8px] font-mono px-1 py-0.5 rounded"
                style={{
                  backgroundColor: "rgba(0,0,0,0.3)",
                  color: "rgba(255,255,255,0.8)",
                }}
              >
                {fov}° · {distance.toFixed(1)}m
              </span>
            </div>

            {/* Phone status bar */}
            <div className="absolute top-0 left-0 right-0 h-5 pointer-events-none flex items-center justify-between px-3">
              <span className="text-[8px] font-medium" style={{ color: "rgba(255,255,255,0.35)" }}>
                9:41
              </span>
              <div className="flex items-center gap-1">
                <Smartphone className="w-2 h-2" style={{ color: "rgba(255,255,255,0.35)" }} />
              </div>
            </div>
          </div>

          {/* Home indicator */}
          {orientation === "portrait" ? (
            <div
              className="absolute bottom-1.5 left-1/2 -translate-x-1/2"
              style={{
                width: 80,
                height: 3,
                borderRadius: 2,
                backgroundColor: "rgba(255,255,255,0.25)",
              }}
            />
          ) : (
            <div
              className="absolute right-1.5 top-1/2 -translate-y-1/2"
              style={{
                width: 3,
                height: 80,
                borderRadius: 2,
                backgroundColor: "rgba(255,255,255,0.25)",
              }}
            />
          )}
        </div>
      </div>
    </div>
  );
}
