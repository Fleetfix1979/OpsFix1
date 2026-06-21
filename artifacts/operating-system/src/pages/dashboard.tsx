import React, { useState } from "react";
import {
  useGetDashboardSummary,
  useListRoles,
  useGetCompanyProfile,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "wouter";
import { FileText, Calendar } from "lucide-react";
import { ROLE_GROUPS, type RoleGroup } from "@/lib/roleGroups";
import { RoleWheelDialog } from "@/components/RoleWheelDialog";

const CENTER = 200;
const R_OUTER = 188;
const R_INNER = 96;
const LABEL_R = (R_OUTER + R_INNER) / 2;
const GAP_DEG = 1.6;

function polar(r: number, deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [CENTER + r * Math.cos(a), CENTER + r * Math.sin(a)];
}

function annularSector(startDeg: number, endDeg: number): string {
  const [x1, y1] = polar(R_OUTER, startDeg);
  const [x2, y2] = polar(R_OUTER, endDeg);
  const [x3, y3] = polar(R_INNER, endDeg);
  const [x4, y4] = polar(R_INNER, startDeg);
  const large = endDeg - startDeg > 180 ? 1 : 0;
  return [
    `M ${x1} ${y1}`,
    `A ${R_OUTER} ${R_OUTER} 0 ${large} 1 ${x2} ${y2}`,
    `L ${x3} ${y3}`,
    `A ${R_INNER} ${R_INNER} 0 ${large} 0 ${x4} ${y4}`,
    "Z",
  ].join(" ");
}

// Four 90-degree wedges centered at the cardinal points (top, right, bottom, left).
const WEDGE_BASES = [-135, -45, 45, 135];

function RoleWheel({
  counts,
  onSelectGroup,
}: {
  counts: Record<string, number>;
  onSelectGroup: (group: RoleGroup) => void;
}) {
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <div className="relative mx-auto w-full max-w-[460px] aspect-square">
      <svg viewBox="0 0 400 400" className="w-full h-full overflow-visible">
        {ROLE_GROUPS.map((group: RoleGroup, i) => {
          const start = WEDGE_BASES[i]! + GAP_DEG;
          const end = WEDGE_BASES[i]! + 90 - GAP_DEG;
          const midDeg = WEDGE_BASES[i]! + 45;
          const isHover = hovered === group.key;
          const [ox, oy] = polar(isHover ? 8 : 0, midDeg);
          const offX = ox - CENTER;
          const offY = oy - CENTER;
          const [lx, ly] = polar(LABEL_R, midDeg);
          const Icon = group.icon;
          return (
            <g
              key={group.key}
              role="button"
              tabIndex={0}
              aria-label={`${group.label} view`}
              onClick={() => onSelectGroup(group)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectGroup(group);
                }
              }}
              onFocus={() => setHovered(group.key)}
              onBlur={() => setHovered(null)}
              onMouseEnter={() => setHovered(group.key)}
              onMouseLeave={() => setHovered(null)}
              className="rw-wedge"
              style={{
                cursor: "pointer",
                transform: `translate(${offX}px, ${offY}px)`,
                transition: "transform 220ms cubic-bezier(0.22,1,0.36,1)",
              }}
            >
              <path
                d={annularSector(start, end)}
                fill={group.color}
                opacity={hovered && !isHover ? 0.55 : 1}
                style={{ transition: "opacity 200ms ease" }}
              />
              <foreignObject
                x={lx - 62}
                y={ly - 42}
                width={124}
                height={84}
                style={{ pointerEvents: "none" }}
              >
                <div className="flex h-[84px] w-[124px] flex-col items-center justify-center text-center text-white select-none">
                  <Icon className="h-6 w-6 mb-1" strokeWidth={1.75} />
                  <div className="text-sm font-serif font-bold leading-tight">{group.label}</div>
                  <div className="text-[11px] font-medium text-white/80">
                    {counts[group.key] ?? 0} {counts[group.key] === 1 ? "role" : "roles"}
                  </div>
                </div>
              </foreignObject>
            </g>
          );
        })}
      </svg>

      {/* Center hub */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <div
          className="flex flex-col items-center justify-center rounded-full bg-card border shadow-sm text-center"
          style={{ width: "47%", height: "47%" }}
        >
          <div className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Command Center
          </div>
          <div className="px-3 mt-1 text-base md:text-lg font-serif font-bold leading-tight text-foreground">
            O&apos;Bryan Solutions
          </div>
          <div className="mt-1 text-[10px] text-muted-foreground">Pick your team</div>
        </div>
      </div>
    </div>
  );
}

export default function Dashboard() {
  const { data: summary, isLoading } = useGetDashboardSummary();
  const { data: roles } = useListRoles();
  const { data: company } = useGetCompanyProfile();
  const [wheelGroup, setWheelGroup] = useState<RoleGroup | null>(null);

  const counts: Record<string, number> = {};
  for (const g of ROLE_GROUPS) counts[g.key] = 0;
  for (const r of roles ?? []) {
    if (r.groupKey && counts[r.groupKey] !== undefined) counts[r.groupKey]++;
  }

  if (isLoading) {
    return (
      <div className="space-y-6">
        <Skeleton className="h-12 w-1/3" />
        <Skeleton className="mx-auto h-[420px] w-[420px] rounded-full" />
      </div>
    );
  }

  if (!summary) return null;

  return (
    <div className="space-y-10 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <div className="text-center">
        <h1 className="text-3xl font-serif font-bold tracking-tight text-foreground">Command Center</h1>
        <p className="text-muted-foreground mt-2">
          {company?.name ? `${company.name} — ` : ""}choose a team to see exactly what they should be doing today.
        </p>
      </div>

      <RoleWheel counts={counts} onSelectGroup={setWheelGroup} />

      <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
        {ROLE_GROUPS.map((g) => (
          <Link key={g.key} href={`/team/${g.key}`}>
            <span className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors cursor-pointer">
              <span className="h-3 w-3 rounded-full" style={{ backgroundColor: g.color }} />
              {g.label}
            </span>
          </Link>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <Card>
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-lg font-serif flex items-center gap-2">
              <FileText className="h-5 w-5 text-primary" /> Pinned Memos
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {summary.pinnedMemos.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">No pinned memos</div>
            ) : (
              <div className="divide-y">
                {summary.pinnedMemos.map((memo) => (
                  <Link href="/memos" key={memo.id} className="block p-4 hover:bg-muted/50 transition-colors">
                    <div className="font-medium">{memo.title}</div>
                    <div className="text-xs text-muted-foreground mt-1 flex gap-2">
                      <span className="text-primary">{memo.category}</span>
                      <span>&bull;</span>
                      <span>{memo.author}</span>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-3 border-b">
            <CardTitle className="text-lg font-serif flex items-center gap-2">
              <Calendar className="h-5 w-5 text-primary" /> Daily Rhythm
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            {summary.upcomingMeetings.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">No meetings scheduled</div>
            ) : (
              <div className="divide-y">
                {summary.upcomingMeetings.map((m) => (
                  <Link href="/meetings" key={m.id} className="block p-4 hover:bg-muted/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div className="font-medium">{m.title}</div>
                      <div className="text-xs font-mono uppercase bg-primary/10 text-primary px-2 py-1 rounded">
                        {m.cadence}
                      </div>
                    </div>
                    <div className="text-xs text-muted-foreground mt-1">Owner: {m.owner}</div>
                  </Link>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {wheelGroup && (
        <RoleWheelDialog
          subject={{
            groupKey: wheelGroup.key,
            centerTitle: wheelGroup.label,
            centerSubtitle: wheelGroup.tagline,
          }}
          onClose={() => setWheelGroup(null)}
        />
      )}
    </div>
  );
}
