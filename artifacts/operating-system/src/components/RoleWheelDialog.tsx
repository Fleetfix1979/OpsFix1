import React, { useState } from "react";
import { Link } from "wouter";
import {
  useListMemos,
  useListMeetings,
  useListPlaybooks,
  useListKnowledge,
  useListRoles,
  useListValues,
  useListGoals,
  useGetCompanyProfile,
  type Role,
} from "@workspace/api-client-react";
import { Dialog, DialogContent } from "@/components/ui/dialog";
import { ImprovementWheel } from "@/components/ImprovementWheel";
import { WHEEL_SEGMENTS, type WheelSegmentKey } from "@/lib/improvementWheel";
import { getGroup } from "@/lib/roleGroups";
import { ChevronLeft, ChevronRight, Pin } from "lucide-react";

const FALLBACK_ACCENT = "#3f7a59";

function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-dashed border-white/10 bg-white/[0.02] p-6 text-center text-sm text-white/45">
      {children}
    </div>
  );
}

function ItemCard({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`rounded-lg border border-white/10 bg-white/[0.04] p-4 ${className}`}
    >
      {children}
    </div>
  );
}

function Chip({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center rounded-full border border-white/15 bg-white/[0.06] px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white/60">
      {children}
    </span>
  );
}

export interface WheelSubject {
  /** Group scope for content filtering; null means company-wide. */
  groupKey: string | null;
  /** Title shown in the wheel hub and header. */
  centerTitle: string;
  /** Subtitle (e.g. role holder, or team tagline). */
  centerSubtitle?: string;
  /** Optional specific role, when opened from a single role card. */
  role?: Role;
}

export function RoleWheelDialog({
  subject: baseSubject,
  onClose,
}: {
  subject: WheelSubject;
  onClose: () => void;
}) {
  const [active, setActive] = useState<WheelSegmentKey>("vision");
  // When viewing a group, the Role Library lets you drill into a single role.
  const [drillRole, setDrillRole] = useState<Role | null>(null);

  const subject: WheelSubject = drillRole
    ? {
        groupKey: drillRole.groupKey ?? null,
        centerTitle: drillRole.title,
        centerSubtitle: drillRole.holder,
        role: drillRole,
      }
    : baseSubject;

  const role = subject.role;
  const group = subject.groupKey ? getGroup(subject.groupKey) : undefined;
  const accent = group?.color ?? FALLBACK_ACCENT;
  const gk = subject.groupKey;

  const memos = useListMemos();
  const meetings = useListMeetings();
  const playbooks = useListPlaybooks();
  const knowledge = useListKnowledge();
  const roles = useListRoles();
  const values = useListValues();
  const goals = useListGoals();
  const company = useGetCompanyProfile();

  // Items matching the role's groupKey, plus company-wide (null) items. For a
  // company-wide role (gk == null) this resolves to null-only items.
  function scoped<T extends { groupKey?: string | null }>(arr: T[] | undefined) {
    return (arr ?? []).filter((x) => x.groupKey === gk || x.groupKey == null);
  }

  const seg = WHEEL_SEGMENTS.find((s) => s.key === active)!;
  const SegIcon = seg.icon;

  function renderContent() {
    switch (active) {
      case "vision": {
        const p = company.data;
        if (company.isLoading) return <EmptyState>Loading…</EmptyState>;
        if (!p) return <EmptyState>No company profile set yet.</EmptyState>;
        return (
          <div className="space-y-4">
            <ItemCard>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                Mission
              </div>
              <p className="mt-1 text-sm text-white/80">{p.mission || "—"}</p>
            </ItemCard>
            <ItemCard>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                Vision
              </div>
              <p className="mt-1 text-sm text-white/80">{p.vision || "—"}</p>
            </ItemCard>
            <ItemCard>
              <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                Target Market
              </div>
              <p className="mt-1 text-sm text-white/80">{p.targetMarket || "—"}</p>
            </ItemCard>
          </div>
        );
      }
      case "memos": {
        if (memos.isLoading) return <EmptyState>Loading…</EmptyState>;
        const list = [...(memos.data ?? [])].sort(
          (a, b) => Number(b.pinned) - Number(a.pinned),
        );
        if (list.length === 0) return <EmptyState>No memos yet.</EmptyState>;
        return (
          <div className="space-y-3">
            {list.map((m) => (
              <ItemCard key={m.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2 font-semibold text-white">
                    {m.pinned ? <Pin className="h-3.5 w-3.5 text-emerald-400" /> : null}
                    {m.title}
                  </div>
                  <Chip>{m.category}</Chip>
                </div>
                <p className="mt-1.5 line-clamp-3 text-sm text-white/65">{m.body}</p>
                <div className="mt-2 text-xs text-white/40">{m.author}</div>
              </ItemCard>
            ))}
          </div>
        );
      }
      case "knowledge": {
        if (knowledge.isLoading) return <EmptyState>Loading…</EmptyState>;
        const list = scoped(knowledge.data);
        if (list.length === 0)
          return <EmptyState>No knowledge articles for this role yet.</EmptyState>;
        return (
          <div className="space-y-3">
            {list.map((a) => (
              <Link key={a.id} href={`/knowledge/${a.id}`} onClick={onClose}>
                <ItemCard className="cursor-pointer transition-colors hover:border-white/25 hover:bg-white/[0.07]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-semibold text-white">{a.title}</div>
                    <Chip>{a.category}</Chip>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-white/65">{a.summary}</p>
                  <div className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-400">
                    Open article <ChevronRight className="h-3 w-3" />
                  </div>
                </ItemCard>
              </Link>
            ))}
          </div>
        );
      }
      case "performance": {
        const goalList = scoped(goals.data);
        const kpiRoles = role
          ? [role]
          : scoped(roles.data).filter((r) => r.kpis.length > 0);
        return (
          <div className="space-y-5">
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                {role ? `${role.title} KPIs` : `${group ? group.label : "Team"} KPIs`}
              </div>
              {kpiRoles.length === 0 ? (
                <EmptyState>No KPIs defined yet.</EmptyState>
              ) : (
                <div className="space-y-4">
                  {kpiRoles.map((r) => (
                    <div key={r.id}>
                      {!role ? (
                        <div className="mb-1.5 text-xs font-semibold text-white/70">{r.title}</div>
                      ) : null}
                      <div className="grid grid-cols-2 gap-3">
                        {r.kpis.map((kpi, i) => (
                          <ItemCard key={i}>
                            <div className="text-xs text-white/50">{kpi.name}</div>
                            <div className="mt-1 font-mono font-medium text-white">{kpi.target}</div>
                          </ItemCard>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                Strategic Goals
              </div>
              {goals.isLoading ? (
                <EmptyState>Loading…</EmptyState>
              ) : goalList.length === 0 ? (
                <EmptyState>No goals set yet.</EmptyState>
              ) : (
                <div className="space-y-3">
                  {goalList.map((g) => (
                    <ItemCard key={g.id}>
                      <div className="flex items-start justify-between gap-3">
                        <div className="font-semibold text-white">{g.title}</div>
                        <Chip>{g.horizon}</Chip>
                      </div>
                      <div className="mt-2 flex items-center gap-2">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-white/10">
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${g.progress}%`, background: accent }}
                          />
                        </div>
                        <span className="font-mono text-xs text-white/60">{g.progress}%</span>
                      </div>
                    </ItemCard>
                  ))}
                </div>
              )}
            </div>
          </div>
        );
      }
      case "team": {
        if (roles.isLoading) return <EmptyState>Loading…</EmptyState>;
        const teammates = scoped(roles.data);
        return (
          <div className="space-y-3">
            {role?.reportsTo ? (
              <ItemCard>
                <div className="text-[10px] font-semibold uppercase tracking-wider text-white/40">
                  Reports to
                </div>
                <div className="mt-1 font-semibold text-white">{role.reportsTo}</div>
              </ItemCard>
            ) : null}
            <div className="text-[11px] font-semibold uppercase tracking-wider text-white/45">
              {group ? group.label : "Team"} Roles
            </div>
            {teammates.length === 0 ? (
              <EmptyState>No other roles in this group.</EmptyState>
            ) : (
              teammates.map((r) => {
                const isCurrent = role != null && r.id === role.id;
                return (
                  <button
                    key={r.id}
                    type="button"
                    disabled={isCurrent}
                    onClick={() => {
                      if (isCurrent) return;
                      setDrillRole(r);
                      setActive("vision");
                    }}
                    className={`w-full rounded-lg border p-4 text-left transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/60 ${
                      isCurrent
                        ? "cursor-default border-emerald-500/40 bg-emerald-500/[0.06]"
                        : "border-white/10 bg-white/[0.04] hover:border-white/25 hover:bg-white/[0.07]"
                    }`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <div className="font-semibold text-white">{r.title}</div>
                        <div className="text-sm text-white/55">{r.holder}</div>
                      </div>
                      {isCurrent ? (
                        <Chip>This role</Chip>
                      ) : (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                          Open wheel <ChevronRight className="h-3 w-3" />
                        </span>
                      )}
                    </div>
                  </button>
                );
              })
            )}
          </div>
        );
      }
      case "workflows": {
        if (playbooks.isLoading) return <EmptyState>Loading…</EmptyState>;
        const list = scoped(playbooks.data);
        if (list.length === 0)
          return <EmptyState>No playbooks for this role yet.</EmptyState>;
        return (
          <div className="space-y-3">
            {list.map((p) => (
              <Link key={p.id} href="/playbooks" onClick={onClose}>
                <ItemCard className="cursor-pointer transition-colors hover:border-white/25 hover:bg-white/[0.07]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="font-semibold text-white">{p.title}</div>
                    <Chip>{p.steps.length} steps</Chip>
                  </div>
                  <p className="mt-1.5 line-clamp-2 text-sm text-white/65">{p.description}</p>
                  <div className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-400">
                    Open playbooks <ChevronRight className="h-3 w-3" />
                  </div>
                </ItemCard>
              </Link>
            ))}
          </div>
        );
      }
      case "meetings": {
        if (meetings.isLoading) return <EmptyState>Loading…</EmptyState>;
        const list = scoped(meetings.data);
        if (list.length === 0)
          return <EmptyState>No meetings for this role yet.</EmptyState>;
        return (
          <div className="space-y-3">
            {list.map((m) => (
              <ItemCard key={m.id}>
                <div className="flex items-start justify-between gap-3">
                  <div className="font-semibold text-white">{m.title}</div>
                  <Chip>{m.cadence}</Chip>
                </div>
                <p className="mt-1.5 line-clamp-2 text-sm text-white/65">{m.agenda}</p>
                <div className="mt-2 flex items-center gap-3 text-xs text-white/40">
                  <span>{m.owner}</span>
                  {m.nextDate ? <span>Next: {m.nextDate}</span> : null}
                </div>
              </ItemCard>
            ))}
          </div>
        );
      }
      case "values": {
        const valueList = values.data ?? [];
        return (
          <div className="space-y-5">
            <div>
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                Core Values
              </div>
              {values.isLoading ? (
                <EmptyState>Loading…</EmptyState>
              ) : valueList.length === 0 ? (
                <EmptyState>No core values defined yet.</EmptyState>
              ) : (
                <div className="space-y-3">
                  {valueList.map((v) => (
                    <ItemCard key={v.id}>
                      <div className="font-semibold text-white">{v.title}</div>
                      <p className="mt-1 text-sm text-white/65">{v.description}</p>
                    </ItemCard>
                  ))}
                </div>
              )}
            </div>
            {group && group.focus.length > 0 ? (
              <div>
                <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">
                  Focus for {group.label}
                </div>
                <ItemCard>
                  <ul className="space-y-2">
                    {group.focus.map((f, i) => (
                      <li key={i} className="flex gap-2 text-sm text-white/75">
                        <span className="mt-1 h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: accent }} />
                        {f}
                      </li>
                    ))}
                  </ul>
                </ItemCard>
              </div>
            ) : null}
          </div>
        );
      }
      default:
        return null;
    }
  }

  return (
    <Dialog open onOpenChange={(v) => (!v ? onClose() : undefined)}>
      <DialogContent className="max-h-[92vh] w-[96vw] max-w-5xl overflow-hidden border-white/10 bg-[#0b0d0c] p-0 text-white">
        <div className="grid max-h-[92vh] md:grid-cols-[minmax(0,420px)_1fr]">
          {/* Wheel side */}
          <div className="flex flex-col items-center justify-center gap-5 border-b border-white/10 bg-gradient-to-b from-[#101713] to-[#0b0d0c] p-6 md:border-b-0 md:border-r md:p-8">
            {drillRole ? (
              <button
                type="button"
                onClick={() => {
                  setDrillRole(null);
                  setActive("team");
                }}
                className="self-start inline-flex items-center gap-1 text-xs font-medium text-white/60 transition-colors hover:text-white"
              >
                <ChevronLeft className="h-3.5 w-3.5" /> Back to {baseSubject.centerTitle}
              </button>
            ) : null}
            <div className="text-center">
              <div className="text-[11px] font-semibold uppercase tracking-[0.2em] text-emerald-400/80">
                Continuous Improvement
              </div>
              <h2 className="mt-1 font-serif text-2xl font-bold text-white">{subject.centerTitle}</h2>
              <div className="mt-1 flex items-center justify-center gap-2 text-sm text-white/55">
                {subject.centerSubtitle ? <span>{subject.centerSubtitle}</span> : null}
                {group ? (
                  <span
                    className="inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-medium text-white"
                    style={{ backgroundColor: accent }}
                  >
                    {group.label}
                  </span>
                ) : null}
              </div>
            </div>
            <ImprovementWheel
              activeKey={active}
              onSelect={setActive}
              accent={accent}
              centerTitle={subject.centerTitle}
              centerSubtitle={subject.centerSubtitle}
            />
            <p className="max-w-[320px] text-center text-xs text-white/40">
              Tap a segment to see the standards, processes and resources for each pillar.
            </p>
          </div>

          {/* Detail side */}
          <div className="flex max-h-[92vh] flex-col overflow-hidden">
            <div className="flex items-start gap-3 border-b border-white/10 p-6 md:p-8">
              <div
                className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                style={{ backgroundColor: `${accent}33` }}
              >
                <SegIcon className="h-5 w-5" style={{ color: accent }} strokeWidth={1.75} />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-semibold text-white/40">{seg.index}</span>
                  <h3 className="font-serif text-xl font-bold text-white">{seg.label}</h3>
                </div>
                <p className="mt-0.5 text-sm text-white/55">{seg.blurb}</p>
              </div>
              <Link
                href={seg.route}
                onClick={onClose}
                className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-white/15 bg-white/[0.06] px-3 py-1.5 text-xs font-medium text-white/80 transition-colors hover:border-white/30 hover:bg-white/[0.1] hover:text-white"
              >
                Open section <ChevronRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            <div className="flex-1 overflow-y-auto p-6 md:p-8">{renderContent()}</div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
