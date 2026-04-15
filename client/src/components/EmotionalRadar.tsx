/*
  GenStudio — Emotional DNA Radar
  Floating panel in bottom-right. Radar chart showing the game's emotional profile.
  Matches Focused Workflows floating panel aesthetic.
*/

import { motion } from "framer-motion";
import { EMOTION_CONFIG, type EmotionType } from "@/lib/gameData";

interface EmotionalRadarProps {
  emotions: Record<EmotionType, number>;
  size?: number;
}

const EMOTIONS_ORDER: EmotionType[] = [
  "curiosity",
  "wonder",
  "greed",
  "pride",
  "power",
  "tension",
  "fear",
  "belonging",
];

export default function EmotionalRadar({
  emotions,
  size = 160,
}: EmotionalRadarProps) {
  const cx = size / 2;
  const cy = size / 2;
  const maxR = size / 2 - 22;
  const angleStep = (Math.PI * 2) / EMOTIONS_ORDER.length;

  const dataPoints = EMOTIONS_ORDER.map((emotion, i) => {
    const angle = angleStep * i - Math.PI / 2;
    const value = emotions[emotion] || 0;
    const r = maxR * Math.max(value, 0.05);
    return {
      x: cx + r * Math.cos(angle),
      y: cy + r * Math.sin(angle),
      emotion,
      value,
      labelX: cx + (maxR + 14) * Math.cos(angle),
      labelY: cy + (maxR + 14) * Math.sin(angle),
    };
  });

  const polygonPoints = dataPoints.map((p) => `${p.x},${p.y}`).join(" ");
  const rings = [0.25, 0.5, 0.75, 1.0];

  const topEmotions = [...EMOTIONS_ORDER]
    .sort((a, b) => (emotions[b] || 0) - (emotions[a] || 0))
    .slice(0, 3);

  return (
    <div className="flex flex-col items-center">
      <div className="text-[10px] font-semibold text-muted-foreground mb-1.5 uppercase tracking-wider">
        Emotional DNA
      </div>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`}>
        {/* Grid rings */}
        {rings.map((ring) => {
          const ringPoints = EMOTIONS_ORDER.map((_, i) => {
            const angle = angleStep * i - Math.PI / 2;
            const r = maxR * ring;
            return `${cx + r * Math.cos(angle)},${cy + r * Math.sin(angle)}`;
          }).join(" ");
          return (
            <polygon
              key={ring}
              points={ringPoints}
              fill="none"
              stroke="oklch(0.88 0.005 70)"
              strokeWidth={0.75}
            />
          );
        })}

        {/* Axis lines */}
        {EMOTIONS_ORDER.map((_, i) => {
          const angle = angleStep * i - Math.PI / 2;
          return (
            <line
              key={i}
              x1={cx}
              y1={cy}
              x2={cx + maxR * Math.cos(angle)}
              y2={cy + maxR * Math.sin(angle)}
              stroke="oklch(0.88 0.005 70)"
              strokeWidth={0.75}
            />
          );
        })}

        {/* Filled area */}
        <motion.polygon
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
          points={polygonPoints}
          fill="oklch(0.55 0.20 260 / 0.10)"
          stroke="oklch(0.55 0.20 260 / 0.45)"
          strokeWidth={1.5}
          style={{ transformOrigin: `${cx}px ${cy}px` }}
        />

        {/* Data points */}
        {dataPoints.map((p, i) => (
          <motion.circle
            key={p.emotion}
            initial={{ opacity: 0, r: 0 }}
            animate={{ opacity: 1, r: 2.5 }}
            transition={{ delay: 0.3 + i * 0.05 }}
            cx={p.x}
            cy={p.y}
            fill={EMOTION_CONFIG[p.emotion].color}
            stroke="white"
            strokeWidth={1.5}
          />
        ))}

        {/* Labels */}
        {dataPoints.map((p) => (
          <text
            key={p.emotion}
            x={p.labelX}
            y={p.labelY}
            textAnchor="middle"
            dominantBaseline="middle"
            className="text-[8px] font-medium"
            fill={
              p.value > 0.5
                ? EMOTION_CONFIG[p.emotion].color
                : "oklch(0.55 0.01 70)"
            }
          >
            {EMOTION_CONFIG[p.emotion].label}
          </text>
        ))}
      </svg>

      {/* Top emotions summary */}
      <div className="flex gap-2 mt-1.5">
        {topEmotions.map((emotion) => (
          <div
            key={emotion}
            className="flex items-center gap-1 text-[9px] font-medium"
          >
            <div
              className="w-1.5 h-1.5 rounded-full"
              style={{ backgroundColor: EMOTION_CONFIG[emotion].color }}
            />
            <span style={{ color: EMOTION_CONFIG[emotion].color }}>
              {EMOTION_CONFIG[emotion].label}
            </span>
            <span className="text-muted-foreground">
              {Math.round((emotions[emotion] || 0) * 100)}%
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
