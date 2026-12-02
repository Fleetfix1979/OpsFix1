import {
  useGetMe,
  useGetAssistantUsage,
  getGetAssistantUsageQueryKey,
} from "@workspace/api-client-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  BookOpenCheck,
  Globe,
  CircleAlert,
  MessageSquareText,
  Users,
  Hash,
} from "lucide-react";

function outcomeBadge(outcome: string) {
  if (outcome === "not_in_playbook") {
    return <Badge variant="outline">Not in your Playbook</Badge>;
  }
  if (outcome === "grounded") {
    return (
      <Badge className="bg-emerald-100 text-emerald-800 hover:bg-emerald-100 border-transparent">
        Playbook
      </Badge>
    );
  }
  if (outcome === "web" || outcome === "general_ai") {
    return (
      <Badge className="bg-amber-100 text-amber-800 hover:bg-amber-100 border-transparent">
        AI answered
      </Badge>
    );
  }
  return (
    <Badge className="bg-red-100 text-red-800 hover:bg-red-100 border-transparent">
      No answer
    </Badge>
  );
}

function formatWhen(iso: string) {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
  });
}

export default function Usage() {
  const meQuery = useGetMe();
  const isOwner = meQuery.data?.role === "owner";
  const usageQuery = useGetAssistantUsage({
    query: { enabled: isOwner, queryKey: getGetAssistantUsageQueryKey() },
  });

  if (meQuery.isLoading || (isOwner && usageQuery.isLoading)) {
    return (
      <div className="text-muted-foreground text-sm py-12 text-center">
        Loading usage report...
      </div>
    );
  }

  if (!isOwner) {
    return (
      <div className="text-muted-foreground text-sm py-12 text-center">
        Only owners can view the usage report.
      </div>
    );
  }

  const data = usageQuery.data;
  if (!data) {
    return (
      <div className="text-muted-foreground text-sm py-12 text-center">
        Could not load the usage report. Try again.
      </div>
    );
  }

  const { totals, topQuestions, topTerms, perUser, recent } = data;

  const stats = [
    {
      label: "Total searches",
      value: totals.total,
      icon: MessageSquareText,
      tint: "text-primary",
    },
    {
      label: "Answered from playbook",
      value: totals.grounded,
      icon: BookOpenCheck,
      tint: "text-emerald-600",
    },
    {
      label: "AI / web answered",
      value: totals.aiAssisted,
      icon: Globe,
      tint: "text-amber-600",
    },
    {
      label: "No answer",
      value: totals.unanswered,
      icon: CircleAlert,
      tint: "text-red-600",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold tracking-tight flex items-center gap-3">
          <Sparkles className="h-7 w-7 text-primary" /> Assistant Usage
        </h1>
        <p className="text-muted-foreground mt-1">
          Who is asking the playbook, what they search for, and where the
          playbook had no documented answer.
        </p>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <Card key={s.label}>
            <CardContent className="pt-6">
              <div className="flex items-center gap-3">
                <s.icon className={`h-6 w-6 ${s.tint}`} />
                <div>
                  <div className="text-2xl font-bold leading-none">
                    {s.value}
                  </div>
                  <div className="text-xs text-muted-foreground mt-1">
                    {s.label}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">Response performance</CardTitle>
          <p className="text-sm text-muted-foreground">Latest 50 timed questions. Cache hits still count as questions in Usage.</p>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          {!data.performance?.length ? <p className="text-sm text-muted-foreground">Timing appears after the next question.</p> : (
            <table className="w-full text-sm">
              <thead><tr className="text-left text-xs text-muted-foreground border-b">
                <th className="py-2 pr-4">Question</th><th className="pr-4">Retrieval</th>
                <th className="pr-4">First text</th><th className="pr-4">Generation</th>
                <th className="pr-4">Total</th><th className="pr-4">Documents</th><th>Cache</th>
              </tr></thead>
              <tbody>{data.performance.map((p, i) => (
                <tr key={`${p.createdAt}-${i}`} className="border-b last:border-0">
                  <td className="py-2 pr-4 min-w-48">{p.question}</td>
                  <td className="pr-4 whitespace-nowrap">{p.retrievalMs} ms</td>
                  <td className="pr-4 whitespace-nowrap">{p.firstTextMs == null ? "—" : `${p.firstTextMs} ms`}</td>
                  <td className="pr-4 whitespace-nowrap">{p.generationMs} ms</td>
                  <td className="pr-4 whitespace-nowrap">{p.totalMs} ms</td>
                  <td className="pr-4">{p.documentsRetrieved}</td><td>{p.cacheHit ? "Hit" : "Miss"}</td>
                </tr>
              ))}</tbody>
            </table>
          )}
        </CardContent>
      </Card>

      {totals.total === 0 ? (
        <Card>
          <CardContent className="py-12 text-center text-muted-foreground text-sm">
            No questions recorded yet. Usage tracking starts now — as your team
            uses Ask the Playbook, this report fills in.
          </CardContent>
        </Card>
      ) : (
        <>
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <MessageSquareText className="h-5 w-5 text-primary" /> Most
                  common questions
                </CardTitle>
              </CardHeader>
              <CardContent>
                {topQuestions.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    Nothing yet.
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {topQuestions.map((q) => (
                      <li
                        key={q.question}
                        className="flex items-start justify-between gap-3"
                      >
                        <div className="min-w-0">
                          <div className="text-sm font-medium leading-snug">
                            {q.question}
                          </div>
                          <div className="text-xs text-muted-foreground mt-0.5">
                            {q.count} {q.count === 1 ? "search" : "searches"} ·
                            last {formatWhen(q.lastAsked)}
                          </div>
                        </div>
                        {outcomeBadge(q.lastOutcome)}
                      </li>
                    ))}
                  </ul>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-lg">
                  <Hash className="h-5 w-5 text-primary" /> Most common search
                  terms
                </CardTitle>
              </CardHeader>
              <CardContent>
                {topTerms.length === 0 ? (
                  <div className="text-sm text-muted-foreground">
                    Nothing yet.
                  </div>
                ) : (
                  <div className="flex flex-wrap gap-2">
                    {topTerms.map((t) => (
                      <span
                        key={t.term}
                        className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5 text-sm"
                      >
                        <span className="font-medium">{t.term}</span>
                        <span className="text-xs text-muted-foreground">
                          {t.count}
                        </span>
                      </span>
                    ))}
                  </div>
                )}
              </CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <Users className="h-5 w-5 text-primary" /> Usage by person
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs text-muted-foreground border-b">
                      <th className="py-2 pr-4 font-medium">Person</th>
                      <th className="py-2 pr-4 font-medium">Searches</th>
                      <th className="py-2 pr-4 font-medium">From playbook</th>
                      <th className="py-2 pr-4 font-medium">AI / web</th>
                      <th className="py-2 pr-4 font-medium">No answer</th>
                      <th className="py-2 font-medium">Last active</th>
                    </tr>
                  </thead>
                  <tbody>
                    {perUser.map((u) => (
                      <tr key={u.name} className="border-b last:border-0">
                        <td className="py-2.5 pr-4 font-medium">{u.name}</td>
                        <td className="py-2.5 pr-4">{u.count}</td>
                        <td className="py-2.5 pr-4 text-emerald-700">
                          {u.grounded}
                        </td>
                        <td className="py-2.5 pr-4 text-amber-700">
                          {u.aiAssisted}
                        </td>
                        <td className="py-2.5 pr-4 text-red-700">
                          {u.unanswered}
                        </td>
                        <td className="py-2.5 text-muted-foreground">
                          {formatWhen(u.lastAsked)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2 text-lg">
                <CircleAlert className="h-5 w-5 text-amber-600" /> Not in your Playbook
              </CardTitle>
              <p className="text-sm text-muted-foreground">
                Recent questions where Ask did not find a supported Playbook answer.
                Review the question and sources before deciding whether documentation is missing.
              </p>
            </CardHeader>
            <CardContent>
              {recent.length === 0 ? (
                <div className="text-sm text-muted-foreground">
                  No Playbook misses have been logged recently.
                </div>
              ) : (
                <ul className="space-y-3">
                  {recent.map((r, i) => (
                    <li
                      key={`${r.createdAt}-${i}`}
                      className="flex items-start justify-between gap-3"
                    >
                      <div className="min-w-0">
                        <div className="text-sm font-medium leading-snug">
                          {r.question}
                        </div>
                        <div className="text-xs text-muted-foreground mt-0.5">
                          {r.userName} · {formatWhen(r.createdAt)}
                        </div>
                      </div>
                      {outcomeBadge(r.outcome)}
                    </li>
                  ))}
                </ul>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
