/*
 * PropertiesPanel — Generic properties panel (right side, default mode)
 * Design: GenStudio — white floating panel, Meta blue accents, system font
 */
import { Box, Move3D, Palette, RotateCw } from "lucide-react";
import type { SceneObjectInfo } from "./ThreeScene";

interface PropertiesPanelProps {
  selectedObject: SceneObjectInfo | null;
  visible: boolean;
}

const GS = {
  border: "#E4E6EB",
  bg: "#FFFFFF",
  surface: "#F0F2F5",
  textPrimary: "#050505",
  textSecondary: "#65676B",
  textMuted: "#8A8D91",
  shadow: "0 2px 8px rgba(0,0,0,0.08), 0 0 0 1px rgba(0,0,0,0.04)",
  mono: "'Source Code Pro', ui-monospace, monospace",
  font: "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
};

export default function PropertiesPanel({
  selectedObject,
  visible,
}: PropertiesPanelProps) {
  return (
    <div
      className="absolute right-4 z-20 transition-all duration-500 ease-out"
      style={{
        top: 56,
        width: 240,
        opacity: visible ? 1 : 0,
        transform: `translateX(${visible ? "0" : "40px"})`,
        pointerEvents: visible ? "auto" : "none",
        boxShadow: GS.shadow,
        borderRadius: 12,
        overflow: "hidden",
        backgroundColor: GS.bg,
        border: `1px solid ${GS.border}`,
        fontFamily: GS.font,
      }}
    >
      {/* Header */}
      <div
        className="px-3 py-2.5 flex items-center gap-2"
        style={{ borderBottom: `1px solid ${GS.border}` }}
      >
        <Box className="w-3.5 h-3.5" style={{ color: GS.textMuted }} />
        <span
          className="text-[13px] font-semibold"
          style={{ color: GS.textPrimary }}
        >
          Properties
        </span>
      </div>

      {selectedObject ? (
        <div className="p-3 space-y-3">
          {/* Object name */}
          <div>
            <label
              className="text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: GS.textMuted }}
            >
              Name
            </label>
            <div
              className="mt-1 px-2.5 py-1.5 rounded-md text-[13px]"
              style={{ backgroundColor: GS.surface, color: GS.textPrimary }}
            >
              {selectedObject.name}
            </div>
          </div>

          {/* Type */}
          <div>
            <label
              className="text-[10px] font-semibold uppercase tracking-wider"
              style={{ color: GS.textMuted }}
            >
              Type
            </label>
            <div
              className="mt-1 px-2.5 py-1.5 rounded-md text-[13px]"
              style={{ backgroundColor: GS.surface, color: GS.textSecondary }}
            >
              {selectedObject.type}
            </div>
          </div>

          {/* Position */}
          <div>
            <label
              className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
              style={{ color: GS.textMuted }}
            >
              <Move3D className="w-3 h-3" />
              Position
            </label>
            <div className="grid grid-cols-3 gap-1 mt-1">
              {["X", "Y", "Z"].map((axis, i) => {
                const pos = selectedObject.mesh.position;
                const val = [pos.x, pos.y, pos.z][i];
                return (
                  <div
                    key={axis}
                    className="px-2 py-1.5 rounded-md text-center"
                    style={{ backgroundColor: GS.surface }}
                  >
                    <span
                      className="text-[9px] font-semibold uppercase"
                      style={{ color: GS.textMuted }}
                    >
                      {axis}
                    </span>
                    <div
                      className="text-[11px]"
                      style={{ fontFamily: GS.mono, color: GS.textPrimary }}
                    >
                      {val.toFixed(1)}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Rotation */}
          <div>
            <label
              className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
              style={{ color: GS.textMuted }}
            >
              <RotateCw className="w-3 h-3" />
              Rotation
            </label>
            <div className="grid grid-cols-3 gap-1 mt-1">
              {["X", "Y", "Z"].map((axis) => (
                <div
                  key={axis}
                  className="px-2 py-1.5 rounded-md text-center"
                  style={{ backgroundColor: GS.surface }}
                >
                  <span
                    className="text-[9px] font-semibold uppercase"
                    style={{ color: GS.textMuted }}
                  >
                    {axis}
                  </span>
                  <div
                    className="text-[11px]"
                    style={{ fontFamily: GS.mono, color: GS.textPrimary }}
                  >
                    0.0°
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Colour */}
          <div>
            <label
              className="text-[10px] font-semibold uppercase tracking-wider flex items-center gap-1"
              style={{ color: GS.textMuted }}
            >
              <Palette className="w-3 h-3" />
              Colour
            </label>
            <div className="flex items-center gap-2 mt-1.5">
              <div
                className="w-7 h-7 rounded-md border"
                style={{
                  backgroundColor: selectedObject.color,
                  borderColor: GS.border,
                }}
              />
              <span
                className="text-[11px]"
                style={{ fontFamily: GS.mono, color: GS.textSecondary }}
              >
                {selectedObject.color}
              </span>
            </div>
          </div>
        </div>
      ) : (
        <div className="p-6 text-center">
          <Box
            className="w-7 h-7 mx-auto mb-2"
            style={{ color: GS.textMuted, opacity: 0.3 }}
          />
          <p className="text-[12px]" style={{ color: GS.textMuted }}>
            Select an object to view its properties
          </p>
        </div>
      )}
    </div>
  );
}
