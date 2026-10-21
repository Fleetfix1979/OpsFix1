import { useEffect, useRef, useState } from "react";
import { useUser } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { MessageSquare } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";
import {
  useGetMe,
  useCreateUserFeedback,
  getListUserFeedbackQueryKey,
  type UserFeedbackInput,
} from "@workspace/api-client-react";
import { toast } from "@/hooks/use-toast";

const MAX = 10000;
const CATEGORIES: { value: string; label: string }[] = [
  { value: "bug", label: "Bug" },
  { value: "idea", label: "Idea" },
  { value: "playbook", label: "Playbook / content issue" },
  { value: "other", label: "Other" },
];

function FeedbackWidget({ orgId, fetching }: { orgId: number; fetching: boolean }) {
  const qc = useQueryClient();
  const create = useCreateUserFeedback();
  const [open, setOpen] = useState(false);
  const [text, setText] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState("/");
  const openOrgRef = useRef(orgId);
  const orgRef = useRef(orgId);
  orgRef.current = orgId;
  const fetchingRef = useRef(fetching);
  fetchingRef.current = fetching;
  const pending = create.isPending;

  const openDialog = () => {
    setPage(window.location.pathname);
    openOrgRef.current = orgRef.current;
    setOpen(true);
  };
  const openRef = useRef(openDialog);
  openRef.current = openDialog;
  useEffect(() => {
    const h = () => openRef.current();
    window.addEventListener("opsfix:open-feedback", h);
    return () => window.removeEventListener("opsfix:open-feedback", h);
  }, []);

  const close = () => {
    if (!pending) setOpen(false);
  };

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (pending) return;
    if (fetchingRef.current || openOrgRef.current !== orgRef.current) {
      setError("Your company changed or is loading. Close this and try again.");
      return;
    }
    const trimmed = text.trim();
    if (!trimmed) {
      setError("Enter your feedback before sending.");
      return;
    }
    if (trimmed.length > MAX) {
      setError(`Feedback must be ${MAX} characters or fewer.`);
      return;
    }
    setError(null);
    const data: UserFeedbackInput = {
      text: trimmed,
      page: (page || "/").slice(0, 2048),
      category: category ? (category as UserFeedbackInput["category"]) : null,
    };
    create.mutate(
      { data },
      {
        onSuccess: () => {
          toast({ title: "Feedback received — thank you" });
          qc.invalidateQueries({ queryKey: getListUserFeedbackQueryKey() });
          setText("");
          setCategory("");
          setError(null);
          setOpen(false);
        },
        onError: () =>
          setError("Could not send feedback. Your draft is kept — try again."),
      },
    );
  };

  return (
    <>
      <button
        type="button"
        data-testid="button-feedback"
        onClick={openDialog}
        className="fixed bottom-4 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground shadow-lg hover:opacity-90"
      >
        <MessageSquare className="h-4 w-4" />
        Feedback
      </button>
      <Dialog
        open={open}
        onOpenChange={(next) => {
          if (!next && pending) return;
          setOpen(next);
        }}
      >
        <DialogContent className="max-h-[100dvh] overflow-y-auto sm:max-w-md">
          <form onSubmit={submit}>
            <DialogHeader>
              <DialogTitle className="font-serif text-xl font-bold">Send feedback</DialogTitle>
              <DialogDescription>Goes to your company owners and admins.</DialogDescription>
            </DialogHeader>
            <label htmlFor="feedback-category" className="mt-4 block text-sm font-medium">
              Category <span className="text-muted-foreground">(optional)</span>
            </label>
            <select
              id="feedback-category"
              data-testid="select-feedback-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="mt-1 h-10 w-full rounded-md border bg-background px-3 text-sm outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="">No category</option>
              {CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
            <label htmlFor="feedback-text" className="mt-4 block text-sm font-medium">
              Feedback
            </label>
            <textarea
              id="feedback-text"
              data-testid="input-feedback-text"
              required
              rows={6}
              maxLength={MAX}
              value={text}
              onChange={(e) => setText(e.target.value)}
              aria-invalid={error ? true : undefined}
              aria-describedby={error ? "feedback-error" : undefined}
              className="mt-1 w-full resize-y rounded-md border bg-background px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-ring"
            />
            <div className="mt-1 text-right text-xs text-muted-foreground">
              {text.length}/{MAX}
            </div>
            {error && (
              <p id="feedback-error" role="alert" className="mt-2 text-sm text-destructive">
                {error}
              </p>
            )}
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => !pending && setOpen(false)}
                disabled={pending}
                className="rounded-md border px-4 py-2 text-sm font-medium hover:bg-muted disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                data-testid="button-submit-feedback"
                disabled={pending}
                className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:opacity-90 disabled:opacity-50"
              >
                {pending ? "Sending..." : "Send feedback"}
              </button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export default function NativeFeedback() {
  const { isSignedIn, user } = useUser();
  if (!isSignedIn || !user) return null;
  return <WithOrg key={user.id} userId={user.id} />;
}

function WithOrg({ userId }: { userId: string }) {
  const { data: me, isFetching } = useGetMe();
  if (!me) return null;
  return (
    <FeedbackWidget
      key={`${userId}:${me.organization.id}`}
      orgId={me.organization.id}
      fetching={isFetching}
    />
  );
}
