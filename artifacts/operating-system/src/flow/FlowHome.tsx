import { Link, useLocation } from "wouter";
import { FLOW_POSITIONS } from "./flow-data";

/**
 * OpsFix flow home — Direction #1 Phase 1.
 * Home = the circle: five word-labeled slices (Sales, Parts, Technicians,
 * Leadership, Managers). Every slice carries its word label and number —
 * never color alone. Tapping a slice opens that position's running-arrow
 * process page. The document library (Knowledge, Playbooks, Memos, Ask the
 * Playbook, Command Center) stays reachable behind this landing.
 */

// Distinct fills; identification never relies on color — every slice is
// numbered and word-labeled in the circle and in the list below it.
const SLICE_FILLS = ["#2563eb", "#059669", "#d97706", "#7c3aed", "#db2777"];

function slicePath(cx: number, cy: number, r: number, startDeg: number, endDeg: number): string {
  const rad = (deg: number) => ((deg - 90) * Math.PI) / 180;
  const x1 = cx + r * Math.cos(rad(startDeg));
  const y1 = cy + r * Math.sin(rad(startDeg));
  const x2 = cx + r * Math.cos(rad(endDeg));
  const y2 = cy + r * Math.sin(rad(endDeg));
  const largeArc = endDeg - startDeg > 180 ? 1 : 0;
  return `M ${cx} ${cy} L ${x1.toFixed(2)} ${y1.toFixed(2)} A ${r} ${r} 0 ${largeArc} 1 ${x2.toFixed(2)} ${y2.toFixed(2)} Z`;
}

function labelPoint(cx: number, cy: number, r: number, midDeg: number): { x: number; y: number } {
  const rad = ((midDeg - 90) * Math.PI) / 180;
  return { x: cx + r * Math.cos(rad), y: cy + r * Math.sin(rad) };
}

export default function FlowHome() {
  const [, navigate] = useLocation();
  const size = 420;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 8;
  const sliceDeg = 360 / FLOW_POSITIONS.length;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-center font-serif text-3xl font-bold">OpsFix</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        Tap a position to open its process.
      </p>

      <div className="mt-6 flex justify-center">
        <svg
          viewBox={`0 0 ${size} ${size}`}
          className="h-auto w-full max-w-[420px]"
          role="navigation"
          aria-label="Positions"
        >
          {FLOW_POSITIONS.map((position, i) => {
            const start = i * sliceDeg;
            const end = start + sliceDeg;
            const mid = start + sliceDeg / 2;
            const label = labelPoint(cx, cy, r * 0.62, mid);
            return (
              <g
                key={position.id}
                role="link"
                tabIndex={0}
                aria-label={`${i + 1}. ${position.label}`}
                className="cursor-pointer"
                onClick={() => navigate(`/flow/${position.id}`)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    navigate(`/flow/${position.id}`);
                  }
                }}
              >
                  <path
                    d={slicePath(cx, cy, r, start, end)}
                    fill={SLICE_FILLS[i % SLICE_FILLS.length]}
                    stroke="#ffffff"
                    strokeWidth={3}
                    className="cursor-pointer transition-opacity hover:opacity-85"
                  />
                  <text
                    x={label.x}
                    y={label.y - 8}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={15}
                    fontWeight={700}
                    pointerEvents="none"
                  >
                    {i + 1}
                  </text>
                  <text
                    x={label.x}
                    y={label.y + 14}
                    textAnchor="middle"
                    fill="#ffffff"
                    fontSize={17}
                    fontWeight={700}
                    pointerEvents="none"
                  >
                    {position.label}
                  </text>
              </g>
            );
          })}
        </svg>
      </div>

      <nav aria-label="Positions list" className="mx-auto mt-8 grid max-w-xl gap-2">
        {FLOW_POSITIONS.map((position, i) => (
          <Link key={position.id} href={`/flow/${position.id}`}>
            <a className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 font-medium shadow-sm transition-colors hover:bg-accent">
              <span
                aria-hidden="true"
                className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full font-bold text-white"
                style={{ backgroundColor: SLICE_FILLS[i % SLICE_FILLS.length] }}
              >
                {i + 1}
              </span>
              <span>{position.label}</span>
              <span className="ml-auto text-sm text-muted-foreground">
                {position.steps.length} steps
              </span>
            </a>
          </Link>
        ))}
      </nav>

      <nav aria-label="Library" className="mx-auto mt-8 flex max-w-xl flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-medium">
        <Link href="/dashboard"><a className="text-primary hover:underline">Command Center</a></Link>
        <Link href="/knowledge"><a className="text-primary hover:underline">Knowledge</a></Link>
        <Link href="/playbooks"><a className="text-primary hover:underline">Playbooks</a></Link>
        <Link href="/memos"><a className="text-primary hover:underline">Memos</a></Link>
        <Link href="/ask"><a className="text-primary hover:underline">Ask the Playbook</a></Link>
      </nav>
    </main>
  );
}
