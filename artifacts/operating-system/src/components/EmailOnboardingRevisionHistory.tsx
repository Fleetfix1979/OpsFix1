import { useState } from "react";
import { useInfiniteQuery } from "@tanstack/react-query";
import {
  getEmailOnboardingTemplateRevisions,
  useGetEmailOnboardingTemplateRevision,
  getGetEmailOnboardingTemplateRevisionQueryKey,
  getGetEmailOnboardingTemplateRevisionsQueryKey,
  useRestoreEmailOnboardingTemplateRevision,
  type EmailOnboardingTemplate,
  type EmailOnboardingTemplateStep,
} from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle } from "@/components/ui/alert-dialog";

export { getGetEmailOnboardingTemplateRevisionsQueryKey };

export function EmailOnboardingRevisionHistory({ step, disabled, expectedRevision, onConflict, onRestore }: {
  step: EmailOnboardingTemplateStep;
  disabled: boolean;
  expectedRevision: number;
  onConflict: (error: unknown) => boolean;
  onRestore: (template: EmailOnboardingTemplate) => void;
}) {
  const [open, setOpen] = useState(false);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [restoreRevision, setRestoreRevision] = useState(0);
  const history = useInfiniteQuery({
    queryKey: [...getGetEmailOnboardingTemplateRevisionsQueryKey(step), "infinite"],
    initialPageParam: undefined as string | undefined,
    queryFn: ({ pageParam, signal }) => getEmailOnboardingTemplateRevisions(
      step, { limit: 25, cursor: pageParam }, { signal },
    ),
    getNextPageParam: page => page.nextCursor ?? undefined,
    enabled: open,
    staleTime: 0,
    refetchOnMount: "always",
  });
  const revisions = history.data?.pages.flatMap(page => page.revisions) ?? [];
  const detail = useGetEmailOnboardingTemplateRevision(step, selectedId ?? 0, {
    query: {
      queryKey: getGetEmailOnboardingTemplateRevisionQueryKey(step, selectedId ?? 0),
      enabled: open && selectedId !== null,
    },
  });
  const selected = detail.data;
  const restore = useRestoreEmailOnboardingTemplateRevision({
    mutation: {
      onSuccess: data => {
        onRestore(data);
        setConfirm(false);
        setSelectedId(null);
        void history.refetch();
      },
      onError: error => {
        if (onConflict(error)) setConfirm(false);
      },
    },
  });
  return (
    <section className="space-y-3 border-t pt-4">
      <Button variant="outline" onClick={() => setOpen(value => !value)} aria-expanded={open}>
        {open ? "Hide revision history" : "View revision history"}
      </Button>
      {open && <>
        <p className="text-xs text-muted-foreground">Saved changes, resets, and restores for this company. Restoring creates a new revision for future enrollments only.</p>
        {history.isLoading && <p className="text-sm">Loading revisions…</p>}
         {history.isError && !history.isFetchNextPageError && <p role="alert" className="text-sm text-destructive">Could not load revisions. <Button variant="link" onClick={() => void history.refetch()}>Try again</Button></p>}
         {history.isSuccess && revisions.length === 0 && <p className="text-sm text-muted-foreground">No recorded changes yet. History begins with the first change.</p>}
        <div className="max-h-52 overflow-auto space-y-2">
           {revisions.map(revision => (
            <button key={revision.id} className={`block w-full rounded border p-3 text-left text-sm ${selectedId === revision.id ? "border-primary bg-muted" : "hover:bg-muted/50"}`} onClick={() => { setSelectedId(revision.id); restore.reset(); }}>
              <span className="font-medium capitalize">{revision.action}</span>
              <span className="block text-xs text-muted-foreground">{revision.actorName} · {new Date(revision.createdAt).toLocaleString()}</span>
              <span className="block truncate">{revision.subject}</span>
            </button>
          ))}
        </div>
         {history.isFetchNextPageError && <p role="alert" className="text-sm text-destructive">Could not load older revisions. Your loaded history is still available.</p>}
         {history.hasNextPage && <Button variant="outline" disabled={history.isFetching} onClick={() => void history.fetchNextPage()}>
           {history.isFetchingNextPage ? "Loading older revisions…" : history.isFetchNextPageError ? "Try loading older revisions again" : "Load older revisions"}
         </Button>}
         {selectedId !== null && detail.isLoading && <p className="text-sm" role="status">Loading revision…</p>}
         {selectedId !== null && detail.isError && <p role="alert" className="text-sm text-destructive">Could not load this revision. <Button variant="link" onClick={() => void detail.refetch()}>Try again</Button></p>}
        {selected && <div className="space-y-3 rounded border p-4">
          <h4 className="font-medium text-sm">Revision #{selected.id}</h4>
          <p className="text-sm break-words">{selected.subject}</p>
          <pre className="whitespace-pre-wrap break-words text-sm max-h-72 overflow-auto font-sans">{selected.body}</pre>
          <Button disabled={disabled || restore.isPending} onClick={() => { setRestoreRevision(expectedRevision); setConfirm(true); }}>Restore this revision</Button>
        </div>}
        {restore.isError && <p role="alert" className="text-sm text-destructive">Could not restore this revision. Please try again.</p>}
      </>}
      <AlertDialog open={confirm} onOpenChange={value => { if (!restore.isPending) setConfirm(value); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Restore this email revision?</AlertDialogTitle>
            <AlertDialogDescription>This replaces the current template and any unsaved draft for this step. A new revision will be recorded. Only future enrollments use this copy; existing recipient messages, queued emails, and provider schedules remain unchanged.</AlertDialogDescription>
          </AlertDialogHeader>
          {restore.isError && <p role="alert" className="text-sm text-destructive">Restore failed. Your current template has not been replaced. Try again.</p>}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={restore.isPending}>Cancel</AlertDialogCancel>
            <AlertDialogAction disabled={!selected || disabled || restore.isPending} onClick={event => { event.preventDefault(); if (selected) restore.mutate({ step, revisionId: selected.id, data: { expectedRevision: restoreRevision } }); }}>
              {restore.isPending ? "Restoring…" : "Confirm restore"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </section>
  );
}