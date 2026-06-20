import React, { useState } from "react";
import { Link } from "wouter";
import {
  useAskAssistant,
  useIllustrateAnswer,
} from "@workspace/api-client-react";
import type {
  AssistantAnswer,
  AssistantIllustration,
} from "@workspace/api-client-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Sparkles,
  Send,
  FileText,
  Loader2,
  ImageIcon,
} from "lucide-react";
import { ROLE_GROUPS } from "@/lib/roleGroups";

const SUGGESTIONS = [
  "How do I request time off?",
  "What are the 3Cs and how do I write them?",
  "What are the board time rules for inspections?",
  "How do I handle a customer who wants to decline work?",
];

// Surfaces a friendly message for illustration failures. When the server
// returns a 429 (daily picture quota reached) it carries a specific,
// human-readable message we want to show verbatim.
function illustrationErrorMessage(error: unknown): string {
  const status = (error as { status?: number } | null)?.status;
  const serverMessage = (
    error as { data?: { error?: unknown } } | null
  )?.data?.error;
  if (status === 429 && typeof serverMessage === "string" && serverMessage) {
    return serverMessage;
  }
  return "Couldn't create a picture. Please try again.";
}

export function AskPlaybook({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState("");
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [result, setResult] = useState<AssistantAnswer | null>(null);
  const [illustration, setIllustration] =
    useState<AssistantIllustration | null>(null);
  const ask = useAskAssistant();
  const illustrate = useIllustrateAnswer();

  const submit = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || ask.isPending) return;
    setResult(null);
    setIllustration(null);
    illustrate.reset();
    setAsked(trimmed);
    const data = await ask.mutateAsync({
      data: { question: trimmed, groupKey: groupKey ?? undefined },
    });
    setResult(data);
  };

  const makePicture = async () => {
    if (!result || illustrate.isPending) return;
    const data = await illustrate.mutateAsync({
      data: { question: asked, answer: result.answer },
    });
    setIllustration(data);
  };

  const reset = () => {
    setQuestion("");
    setAsked("");
    setResult(null);
    setIllustration(null);
    ask.reset();
    illustrate.reset();
  };

  return (
    <Dialog
      open={open}
      onOpenChange={(v) => {
        onOpenChange(v);
        if (!v) reset();
      }}
    >
      <DialogContent className="max-w-2xl max-h-[88vh] overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 font-serif text-xl">
            <Sparkles className="h-5 w-5 text-primary" /> Ask the Playbook
          </DialogTitle>
          <p className="text-sm text-muted-foreground">
            Get the exact path to follow, straight from O&apos;Bryan&apos;s own
            standards. Answers are grounded in our documents only.
          </p>
        </DialogHeader>

        <div className="space-y-4 overflow-y-auto pr-1">
          <div className="space-y-3">
            <Textarea
              autoFocus
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                  submit(question);
                }
              }}
              placeholder="Ask anything about how we do things here..."
              className="min-h-[88px] resize-none"
            />
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setGroupKey(null)}
                className={`text-xs rounded-full border px-3 py-1 transition-colors ${
                  groupKey === null
                    ? "bg-primary text-primary-foreground border-primary"
                    : "hover:bg-muted"
                }`}
              >
                All teams
              </button>
              {ROLE_GROUPS.map((g) => (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setGroupKey(g.key)}
                  className={`text-xs rounded-full border px-3 py-1 transition-colors ${
                    groupKey === g.key
                      ? "text-white border-transparent"
                      : "hover:bg-muted"
                  }`}
                  style={
                    groupKey === g.key
                      ? { backgroundColor: g.color }
                      : undefined
                  }
                >
                  {g.label}
                </button>
              ))}
              <Button
                size="sm"
                className="ml-auto"
                onClick={() => submit(question)}
                disabled={ask.isPending || !question.trim()}
              >
                {ask.isPending ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Send className="mr-1.5 h-4 w-4" />
                )}
                Ask
              </Button>
            </div>
          </div>

          {!result && !ask.isPending && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Try asking
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                {SUGGESTIONS.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => {
                      setQuestion(s);
                      submit(s);
                    }}
                    className="text-left text-sm rounded-lg border px-3 py-2 hover:border-primary/50 hover:bg-muted/40 transition-colors"
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          {ask.isPending && (
            <div className="flex items-center gap-3 text-sm text-muted-foreground py-6">
              <Loader2 className="h-4 w-4 animate-spin" />
              Searching our standards and writing the path...
            </div>
          )}

          {ask.isError && (
            <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
              Something went wrong reaching the assistant. Please try again.
            </div>
          )}

          {result && (
            <div className="space-y-4">
              <div className="rounded-xl border bg-card p-5">
                <div className="whitespace-pre-wrap text-sm leading-relaxed">
                  {result.answer}
                </div>
              </div>

              <div className="space-y-3">
                {!illustration && (
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={makePicture}
                    disabled={illustrate.isPending}
                  >
                    {illustrate.isPending ? (
                      <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                    ) : (
                      <ImageIcon className="mr-1.5 h-4 w-4" />
                    )}
                    {illustrate.isPending
                      ? "Creating a picture..."
                      : "Generate a picture for this answer"}
                  </Button>
                )}

                {illustrate.isError && (
                  <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
                    {illustrationErrorMessage(illustrate.error)}
                  </div>
                )}

                {illustration && (
                  <figure className="space-y-2">
                    <img
                      src={`/api/storage${illustration.objectPath}`}
                      alt={illustration.description}
                      className="w-full rounded-xl border bg-muted"
                      loading="lazy"
                    />
                    <figcaption className="text-xs text-muted-foreground">
                      {illustration.description}
                    </figcaption>
                  </figure>
                )}
              </div>

              {result.citations.length > 0 && (
                <div className="space-y-2">
                  <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                    Sources
                  </div>
                  <div className="space-y-1.5">
                    {result.citations.map((c, i) => (
                      <Link
                        key={`${c.articleId}-${i}`}
                        href={`/knowledge/${c.articleId}`}
                        onClick={() => onOpenChange(false)}
                      >
                        <div className="flex items-start gap-2 rounded-lg border px-3 py-2 text-sm hover:border-primary/50 hover:bg-muted/40 transition-colors cursor-pointer">
                          <FileText className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                          <div>
                            <span className="font-medium">{c.source}</span>
                            {c.heading ? (
                              <span className="text-muted-foreground">
                                {" "}
                                — {c.heading}
                              </span>
                            ) : null}
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              <Button variant="outline" size="sm" onClick={reset}>
                Ask another question
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
