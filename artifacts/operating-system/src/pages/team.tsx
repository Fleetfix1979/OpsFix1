import React from "react";
import { useRoute, Link } from "wouter";
import {
  useListRoles,
  useListPlaybooks,
  useListMeetings,
  useListKnowledge,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { Badge } from "@/components/ui/badge";
import { ArrowLeft, BookOpen, Calendar, Target, User, FileText } from "lucide-react";
import { getGroup, ROLE_GROUPS } from "@/lib/roleGroups";

export default function Team() {
  const [, params] = useRoute("/team/:group");
  const groupKey = params?.group ?? "";
  const group = getGroup(groupKey);

  const { data: roles, isLoading: rolesLoading } = useListRoles();
  const { data: playbooks, isLoading: pbLoading } = useListPlaybooks();
  const { data: meetings, isLoading: mtLoading } = useListMeetings();
  const { data: knowledge } = useListKnowledge();

  if (!group) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-serif font-bold">Team not found</h1>
        <p className="text-muted-foreground">That team group doesn&apos;t exist.</p>
        <Link href="/" className="text-primary hover:underline">Back to Command Center</Link>
      </div>
    );
  }

  const isLoading = rolesLoading || pbLoading || mtLoading;
  const Icon = group.icon;

  const groupRoles = (roles ?? []).filter((r) => r.groupKey === group.key);
  const groupPlaybooks = (playbooks ?? []).filter((p) => p.groupKey === group.key);
  const groupMeetings = (meetings ?? []).filter((m) => m.groupKey === group.key);
  const groupKnowledge = (knowledge ?? []).filter(
    (k) => k.groupKey === group.key || k.groupKey === null,
  );

  return (
    <div className="space-y-8 animate-in fade-in slide-in-from-bottom-4 duration-500">
      <Link href="/" className="inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground transition-colors">
        <ArrowLeft className="h-4 w-4" /> Command Center
      </Link>

      {/* Header banner */}
      <div
        className="rounded-2xl p-8 text-white relative overflow-hidden"
        style={{ background: `linear-gradient(135deg, ${group.color}, ${group.color}cc)` }}
      >
        <div className="flex items-start gap-4">
          <div className="rounded-xl bg-white/15 p-3">
            <Icon className="h-8 w-8" strokeWidth={1.75} />
          </div>
          <div>
            <h1 className="text-3xl font-serif font-bold tracking-tight">{group.label}</h1>
            <p className="text-white/85 mt-1">{group.tagline}</p>
          </div>
        </div>
      </div>

      {/* What they should focus on */}
      <Card>
        <CardHeader className="pb-3 border-b">
          <CardTitle className="text-lg font-serif flex items-center gap-2">
            <Target className="h-5 w-5" style={{ color: group.color }} /> What this team should focus on
          </CardTitle>
        </CardHeader>
        <CardContent className="pt-5">
          <ul className="grid sm:grid-cols-2 gap-3">
            {group.focus.map((f, i) => (
              <li key={i} className="flex items-start gap-2 text-sm">
                <span className="mt-1.5 h-1.5 w-1.5 rounded-full flex-shrink-0" style={{ backgroundColor: group.color }} />
                <span>{f}</span>
              </li>
            ))}
          </ul>
        </CardContent>
      </Card>

      {isLoading ? (
        <Skeleton className="h-[300px] w-full" />
      ) : (
        <>
          {/* Roles */}
          <section className="space-y-4">
            <h2 className="text-xl font-serif font-bold flex items-center gap-2">
              <User className="h-5 w-5" style={{ color: group.color }} /> Roles
            </h2>
            {groupRoles.length === 0 ? (
              <p className="text-muted-foreground text-sm">No roles assigned to this team yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {groupRoles.map((r) => (
                  <Card key={r.id}>
                    <CardContent className="p-5 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="font-serif font-bold">{r.title}</div>
                          <div className="text-xs text-muted-foreground">
                            {r.holder} {r.reportsTo ? `\u00b7 reports to ${r.reportsTo}` : ""}
                          </div>
                        </div>
                        <Badge variant="secondary" className="text-[10px]">{r.department}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground line-clamp-4">{r.responsibilities}</p>
                      {r.kpis.length > 0 && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {r.kpis.map((k, i) => (
                            <span key={i} className="text-[11px] rounded bg-muted px-2 py-1">
                              <span className="font-medium">{k.name}:</span> {k.target}
                            </span>
                          ))}
                        </div>
                      )}
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>

          {/* Playbooks / SOPs */}
          <section className="space-y-4">
            <h2 className="text-xl font-serif font-bold flex items-center gap-2">
              <BookOpen className="h-5 w-5" style={{ color: group.color }} /> Standards &amp; Playbooks
            </h2>
            {groupPlaybooks.length === 0 ? (
              <p className="text-muted-foreground text-sm">No playbooks for this team yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {groupPlaybooks.map((p) => (
                  <Link key={p.id} href="/playbooks">
                    <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                      <CardContent className="p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-serif font-bold">{p.title}</div>
                          <Badge variant="secondary" className="text-[10px]">{p.category}</Badge>
                        </div>
                        <p className="text-sm text-muted-foreground">{p.description}</p>
                        <div className="text-xs text-muted-foreground pt-1">{p.steps.length} steps &middot; {p.owner}</div>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Reference documents */}
          <section className="space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-serif font-bold flex items-center gap-2">
                <FileText className="h-5 w-5" style={{ color: group.color }} /> Reference Documents
              </h2>
              <Link href="/knowledge" className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                Browse all
              </Link>
            </div>
            {groupKnowledge.length === 0 ? (
              <p className="text-muted-foreground text-sm">No reference documents for this team yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {groupKnowledge.map((k) => (
                  <Link key={k.id} href={`/knowledge/${k.id}`}>
                    <Card className="hover:border-primary/50 transition-colors cursor-pointer h-full">
                      <CardContent className="p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <div className="font-serif font-bold flex items-center gap-2 min-w-0">
                            <FileText className="h-4 w-4 text-muted-foreground shrink-0" />
                            <span className="truncate">{k.title}</span>
                          </div>
                          <Badge variant={k.groupKey === null ? "secondary" : "outline"} className="text-[10px] shrink-0">
                            {k.groupKey === null ? "Company-wide" : group.label}
                          </Badge>
                        </div>
                        <p className="text-sm text-muted-foreground line-clamp-2">{k.summary}</p>
                      </CardContent>
                    </Card>
                  </Link>
                ))}
              </div>
            )}
          </section>

          {/* Meetings */}
          <section className="space-y-4">
            <h2 className="text-xl font-serif font-bold flex items-center gap-2">
              <Calendar className="h-5 w-5" style={{ color: group.color }} /> Meetings
            </h2>
            {groupMeetings.length === 0 ? (
              <p className="text-muted-foreground text-sm">No meetings for this team yet.</p>
            ) : (
              <div className="grid md:grid-cols-2 gap-4">
                {groupMeetings.map((m) => (
                  <Card key={m.id}>
                    <CardContent className="p-5 space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <div className="font-serif font-bold">{m.title}</div>
                        <Badge variant="secondary" className="text-[10px] uppercase">{m.cadence}</Badge>
                      </div>
                      <p className="text-sm text-muted-foreground">{m.agenda}</p>
                      <div className="text-xs text-muted-foreground pt-1">Led by {m.owner}</div>
                    </CardContent>
                  </Card>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Jump to other teams */}
      <div className="border-t pt-6">
        <div className="text-sm text-muted-foreground mb-3">Other teams</div>
        <div className="flex flex-wrap gap-3">
          {ROLE_GROUPS.filter((g) => g.key !== group.key).map((g) => {
            const GIcon = g.icon;
            return (
              <Link key={g.key} href={`/team/${g.key}`}>
                <span
                  className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm hover:bg-muted/50 transition-colors cursor-pointer"
                >
                  <GIcon className="h-4 w-4" style={{ color: g.color }} />
                  {g.label}
                </span>
              </Link>
            );
          })}
        </div>
      </div>
    </div>
  );
}
