import { useState } from "react";
import { Link, useLocation } from "wouter";
import { FLOW_POSITIONS } from "./flow-data";
import { searchBasics } from "./basics-search";
import { STANDARDS_VIEWS } from "./standards-data";

/**
 * The Basics — OpsFix Direction #2, item 1 (renamed from Flow).
 * Front door = the circle: five word-labeled slices (Sales, Parts,
 * Technicians, Leadership, Managers). Every slice carries its word label
 * and number — never color alone. Tapping a slice opens that position's
 * page: Basics steps first, Compass below (items 3-4). Search covers the
 * audited surface only and lands on the operation card; Compass returns
 * once. The three standards views sit off this home (item 11). Command
 * Center stays as the audited index behind the Basics (item 2).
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
  const [query, setQuery] = useState("");
  const results = searchBasics(query);
  const size = 420;
  const cx = size / 2;
  const cy = size / 2;
  const r = size / 2 - 8;
  const sliceDeg = 360 / FLOW_POSITIONS.length;

  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="text-center font-serif text-3xl font-bold">The Basics</h1>
      <p className="mt-2 text-center text-sm text-muted-foreground">
        Tap a position to open its process.
      </p>

      <div className="mx-auto mt-6 max-w-xl">
        <label htmlFor="basics-search" className="sr-only">Search The Basics</label>
        <input
          id="basics-search"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search The Basics (e.g. deposit, Compass)"
          className="w-full rounded-xl border bg-card px-4 py-3 shadow-sm"
        />
        {query.trim() ? (
          results.length ? (
            <ul aria-label="Search results" className="mt-2 divide-y rounded-xl border bg-card shadow-sm">
              {results.map((r) => (
                <li key={r.id}>
                  <Link href={r.href}>
                    <a className="block px-4 py-3 hover:bg-accent">
                      <span className="font-medium">{r.title}</span>
                      <span className="block text-sm text-muted-foreground">{r.detail}</span>
                    </a>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-2 rounded-xl border bg-card px-4 py-3 text-sm text-muted-foreground shadow-sm">
              No Basics match. Refer to the Basics circle below.
            </p>
          )
        ) : null}
      </div>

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

      <nav aria-label="Standards" className="mx-auto mt-8 grid max-w-xl gap-2">
        {STANDARDS_VIEWS.map((view) => (
          <Link key={view.id} href={`/standards/${view.id}`}>
            <a className="flex items-center gap-3 rounded-xl border bg-card px-4 py-3 font-medium shadow-sm transition-colors hover:bg-accent">
              <span>{view.label}</span>
              <span className="ml-auto text-sm text-muted-foreground">{view.audience}</span>
            </a>
          </Link>
        ))}
      </nav>

      <nav aria-label="Library" className="mx-auto mt-8 flex max-w-xl flex-wrap justify-center gap-x-5 gap-y-2 text-sm font-medium">
        <Link href="/dashboard"><a className="text-primary hover:underline">Command Center</a></Link>
        <Link href="/knowledge"><a className="text-primary hover:underline">Knowledge</a></Link>
        <Link href="/playbooks"><a className="text-primary hover:underline">Playbooks</a></Link>
        <Link href="/ask"><a className="text-primary hover:underline">Ask the Playbook</a></Link>
      </nav>
    </main>
  );
}
