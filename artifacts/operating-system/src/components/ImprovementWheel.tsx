import React from "react";
import { WHEEL_SEGMENTS, type WheelSegmentKey } from "@/lib/improvementWheel";

const VB = 400;
const C = VB / 2;
const R_OUTER = 188;
const R_INNER = 96;
const GAP_DEG = 1.6;
const R_ICON = (R_OUTER + R_INNER) / 2;

function polar(radius: number, deg: number) {
  const rad = (deg * Math.PI) / 180;
  return { x: C + radius * Math.cos(rad), y: C + radius * Math.sin(rad) };
}

function sectorPath(i: number) {
  const a0 = -90 + i * 45 + GAP_DEG;
  const a1 = -90 + (i + 1) * 45 - GAP_DEG;
  const oS = polar(R_OUTER, a0);
  const oE = polar(R_OUTER, a1);
  const iE = polar(R_INNER, a1);
  const iS = polar(R_INNER, a0);
  return `M ${oS.x} ${oS.y} A ${R_OUTER} ${R_OUTER} 0 0 1 ${oE.x} ${oE.y} L ${iE.x} ${iE.y} A ${R_INNER} ${R_INNER} 0 0 0 ${iS.x} ${iS.y} Z`;
}

function arrowPoints(i: number) {
  const a = -90 + i * 45;
  const tip = polar(R_OUTER + 9, a + 5);
  const b1 = polar(R_OUTER + 13, a - 1);
  const b2 = polar(R_OUTER + 5, a - 1);
  return `${tip.x},${tip.y} ${b1.x},${b1.y} ${b2.x},${b2.y}`;
}

export interface ImprovementWheelProps {
  activeKey: WheelSegmentKey;
  onSelect: (key: WheelSegmentKey) => void;
  /** Accent color (the role group color) used to highlight the active slice. */
  accent: string;
  centerTitle: string;
  centerSubtitle?: string;
}

export function ImprovementWheel({
  activeKey,
  onSelect,
  accent,
  centerTitle,
  centerSubtitle,
}: ImprovementWheelProps) {
  return (
    <div className="relative mx-auto aspect-square w-full max-w-[420px] select-none">
      <svg viewBox={`0 0 ${VB} ${VB}`} className="absolute inset-0 h-full w-full">
        {/* Decorative rotating outer track + arrows */}
        <g style={{ transformOrigin: "200px 200px", animation: "spin 60s linear infinite" }}>
          <circle
            cx={C}
            cy={C}
            r={R_OUTER + 9}
            fill="none"
            stroke="#33473b"
            strokeWidth={1.25}
            strokeDasharray="2 9"
          />
          {WHEEL_SEGMENTS.map((seg, i) => (
            <polygon key={seg.key} points={arrowPoints(i)} fill="#4a6b58" />
          ))}
        </g>

        {/* Segments */}
        {WHEEL_SEGMENTS.map((seg, i) => {
          const active = seg.key === activeKey;
          const base = i % 2 === 0 ? "#2b4d3a" : "#262a2f";
          return (
            <path
              key={seg.key}
              d={sectorPath(i)}
              fill={active ? accent : base}
              stroke="#0b0d0c"
              strokeWidth={2}
              className="cursor-pointer transition-[fill,opacity] duration-200 hover:opacity-90"
              onClick={() => onSelect(seg.key)}
            />
          );
        })}

        {/* Index numbers */}
        {WHEEL_SEGMENTS.map((seg, i) => {
          const p = polar(R_INNER + 18, -90 + i * 45 + 22.5);
          return (
            <text
              key={seg.key}
              x={p.x}
              y={p.y}
              textAnchor="middle"
              dominantBaseline="central"
              fontSize={11}
              fontWeight={600}
              fill={seg.key === activeKey ? "rgba(255,255,255,0.85)" : "rgba(255,255,255,0.35)"}
              pointerEvents="none"
            >
              {seg.index}
            </text>
          );
        })}

        {/* Center hub */}
        <circle cx={C} cy={C} r={R_INNER - 6} fill="#0e1411" stroke="#1f2a23" strokeWidth={2} />
        <circle
          cx={C}
          cy={C}
          r={R_INNER - 14}
          fill="none"
          stroke="#26352c"
          strokeWidth={1}
          strokeDasharray="1 4"
        />
      </svg>

      {/* Icon overlays (clickable) */}
      {WHEEL_SEGMENTS.map((seg, i) => {
        const p = polar(R_ICON, -90 + i * 45 + 22.5);
        const Icon = seg.icon;
        const active = seg.key === activeKey;
        return (
          <button
            key={seg.key}
            type="button"
            onClick={() => onSelect(seg.key)}
            aria-label={seg.label}
            title={seg.label}
            className="group absolute flex -translate-x-1/2 -translate-y-1/2 items-center justify-center"
            style={{ left: `${(p.x / VB) * 100}%`, top: `${(p.y / VB) * 100}%` }}
          >
            <Icon
              className={`h-6 w-6 transition-transform group-hover:scale-110 ${
                active ? "text-white" : "text-white/75"
              }`}
              strokeWidth={1.5}
            />
          </button>
        );
      })}

      {/* Center label */}
      <div className="pointer-events-none absolute left-1/2 top-1/2 w-[42%] -translate-x-1/2 -translate-y-1/2 text-center">
        <div className="text-[10px] font-medium tracking-[0.22em] text-white/45">CONTINUOUS</div>
        <div className="mb-1.5 text-[10px] font-medium tracking-[0.22em] text-emerald-400/80">
          IMPROVEMENT
        </div>
        <div className="line-clamp-2 text-sm font-semibold leading-tight text-white">
          {centerTitle}
        </div>
        {centerSubtitle ? (
          <div className="mt-0.5 line-clamp-1 text-[11px] text-white/50">{centerSubtitle}</div>
        ) : null}
      </div>
    </div>
  );
}
