import {
  useGetMe,
  useListUserFeedback,
  useUpdateUserFeedback,
  getListUserFeedbackQueryKey,
  type UserFeedback,
} from "@workspace/api-client-react";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { Skeleton } from "@/components/ui/skeleton";
import { toast } from "@/hooks/use-toast";

const STATUSES = ["new", "reviewed", "resolved"] as const;
const CAT: Record<string, string> = {
  bug: "Bug",
  idea: "Idea",
  playbook: "Playbook / content issue",
  other: "Other",
};

function Item({ f }: { f: UserFeedback }) {
  const qc = useQueryClient();
  const update = useUpdateUserFeedback();
  const [err, setErr] = useState(false);
  return (
    <li className="rounded-xl border bg-card p-4" data-testid={`row-feedback-${f.id}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="text-sm">
          <span className="font-semibold">{f.username}</span>
          <span className="text-muted-foreground">
            {" "}· {f.role}
            {f.groupKey ? ` · ${f.groupKey}` : ""}
          </span>
        </div>
        <label className="flex items-center gap-2 text-xs text-muted-foreground">
          Status
          <select
            aria-label={`Status for feedback ${f.id}`}
            value={f.status}
            disabled={update.isPending}
            onChange={(e) => {
              setErr(false);
              update.mutate(
                { id: f.id, data: { status: e.target.value as UserFeedback["status"] } },
                {
                  onSuccess: () => {
                    qc.invalidateQueries({ queryKey: getListUserFeedbackQueryKey() });
                    toast({ title: "Status updated" });
                  },
                  onError: () => setErr(true),
                },
              );
            }}
            className="h-9 rounded-md border bg-background px-2 text-sm text-foreground"
          >
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="mt-1 flex flex-wrap gap-x-3 text-xs text-muted-foreground">
        <time dateTime={f.createdAt}>{new Date(f.createdAt).toLocaleString()}</time>
        <span className="break-all">{f.page}</span>
        <span>{f.category ? CAT[f.category] ?? f.category : "No category"}</span>
      </div>
      <p className="mt-3 whitespace-pre-wrap break-words text-sm">{f.text}</p>
      {err && (
        <p role="alert" className="mt-2 text-sm text-destructive">
          Could not update status. Try again.
        </p>
      )}
    </li>
  );
}

export default function Feedback() {
  const { data: me, isLoading: meLoading, isFetching: meFetching } = useGetMe();
  const orgId = me?.organization.id;
  const allowed = !meFetching && me?.role === "owner" || me?.role === "admin";
  const list = useListUserFeedback({
    query: {
      enabled: allowed,
      queryKey: [...getListUserFeedbackQueryKey(), orgId],
      staleTime: 0,
      refetchInterval: 30000,
      refetchOnMount: "always",
      refetchOnWindowFocus: true,
    },
  });

  const sorted = [...(allowed ? list.data ?? [] : [])].sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  return (
    <div>
      <h1 className="font-serif text-3xl font-bold">Feedback inbox</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        What your team has sent from inside OpsFix, newest first.
      </p>
      <div className="mt-6">
        {meLoading || meFetching ? (
          <div className="space-y-3" data-testid="state-loading">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : !allowed ? (
          <div className="rounded-xl border bg-card p-8 text-center" data-testid="state-no-access">
            <h2 className="font-serif text-xl font-bold">No access</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Only owners and admins can read the feedback inbox.
            </p>
          </div>
        ) : list.isLoading ? (
          <div className="space-y-3" data-testid="state-loading">
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
            <Skeleton className="h-24 w-full" />
          </div>
        ) : list.isError ? (
          <div role="alert" className="rounded-xl border bg-card p-8 text-center" data-testid="state-error">
            <p className="text-sm">Could not load feedback.</p>
            <button
              type="button"
              onClick={() => list.refetch()}
              className="mt-4 rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
            >
              Retry
            </button>
          </div>
        ) : sorted.length === 0 ? (
          <div className="rounded-xl border bg-card p-8 text-center" data-testid="state-empty">
            <h2 className="font-serif text-xl font-bold">No feedback yet</h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Submissions from the Feedback button will appear here.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {sorted.map((f) => (
              <Item key={`${orgId}:${f.id}`} f={f} />
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
