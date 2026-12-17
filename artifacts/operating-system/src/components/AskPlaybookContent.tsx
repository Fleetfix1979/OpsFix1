import { useEffect, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import ReactMarkdown, { type Components } from "react-markdown";
import { ApiError } from "@workspace/api-client-react";
import type { AssistantAnswer, AssistantNarrowing, AssistantNarrowingChoice } from "@workspace/api-client-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import {
  Send,
  FileText,
  Loader2,
  Download,
  ArrowRight,
  ChevronDown,
  History,
} from "lucide-react";
import { ROLE_GROUPS } from "@/lib/roleGroups";
import { ExtensionInstallCard } from "./ExtensionInstallCard";
import { usePlaybookConversation } from "@/hooks/usePlaybookConversation";
import { searchBasics } from "@/flow/basics-search";

// Image attachments (diagrams) are rendered inline; other files (manuals,
// forms, etc.) are listed as downloads.
function isImageUrl(url: string): boolean {
  return /\.(png|jpe?g|webp|gif)$/i.test(url);
}

// Distinct color treatments for the clickable source blocks. Kept as full
// literal class strings so Tailwind doesn't purge them.
const SOURCE_COLORS = [
  { bg: "bg-blue-50 hover:bg-blue-100/70", border: "border-blue-200", icon: "text-blue-600", title: "text-blue-900" },
  { bg: "bg-emerald-50 hover:bg-emerald-100/70", border: "border-emerald-200", icon: "text-emerald-600", title: "text-emerald-900" },
  { bg: "bg-amber-50 hover:bg-amber-100/70", border: "border-amber-200", icon: "text-amber-600", title: "text-amber-900" },
  { bg: "bg-violet-50 hover:bg-violet-100/70", border: "border-violet-200", icon: "text-violet-600", title: "text-violet-900" },
  { bg: "bg-rose-50 hover:bg-rose-100/70", border: "border-rose-200", icon: "text-rose-600", title: "text-rose-900" },
  { bg: "bg-cyan-50 hover:bg-cyan-100/70", border: "border-cyan-200", icon: "text-cyan-600", title: "text-cyan-900" },
];

// The model cites standards inline as [1], [2], [1, 2] etc. Those bracket
// numbers are noise to a reader — strip them; the colored source blocks below
// the answer provide the actual links to the full content. We only remove a
// bracketed numeric token when it is NOT immediately followed by "(" so we
// never break a real markdown link like "[1](https://...)".
function stripCitationMarkers(text: string): string {
  return text
    .replace(/[ \t]?\[\d+(?:\s*[,;]\s*\d+)*\](?!\()/g, "")
    .replace(/[ \t]+([.,;:!?])/g, "$1")
    .replace(/[ \t]{2,}/g, " ")
    .trim();
}

const MARKDOWN_COMPONENTS: Components = {
  p: ({ node, ...props }) => (
    <p className="mb-3 last:mb-0 leading-relaxed" {...props} />
  ),
  img: ({ node, src, alt, ...props }) => {
    const raw = typeof src === "string" ? src : "";
    const resolved =
      /^(https?:)?\/\//.test(raw) || raw.startsWith("/")
        ? raw
        : `${import.meta.env.BASE_URL}${raw}`;
    return (
      <img
        src={resolved}
        alt={alt ?? ""}
        loading="lazy"
        className="rounded-lg border my-2 max-w-full"
        {...props}
      />
    );
  },
  ul: ({ node, ...props }) => (
    <ul className="mb-3 last:mb-0 space-y-1.5 pl-1" {...props} />
  ),
  ol: ({ node, ...props }) => (
    <ol className="mb-3 last:mb-0 space-y-2 list-decimal pl-5 marker:font-semibold marker:text-primary" {...props} />
  ),
  li: ({ node, ...props }) => (
    <li className="leading-relaxed" {...props} />
  ),
  strong: ({ node, ...props }) => (
    <strong className="font-semibold text-foreground" {...props} />
  ),
  h1: ({ node, ...props }) => (
    <h3 className="mb-2 mt-1 text-base font-semibold" {...props} />
  ),
  h2: ({ node, ...props }) => (
    <h3 className="mb-2 mt-1 text-base font-semibold" {...props} />
  ),
  h3: ({ node, ...props }) => (
    <h3 className="mb-2 mt-1 text-sm font-semibold uppercase tracking-wide text-muted-foreground" {...props} />
  ),
  a: ({ node, ...props }) => (
    <a className="text-primary underline underline-offset-2" target="_blank" rel="noreferrer" {...props} />
  ),
};

const SUGGESTIONS = [
  "How do I request time off?",
  "What are the 3Cs and how do I write them?",
  "What are the board time rules for inspections?",
  "How do I handle a customer who wants to decline work?",
];

export function AskPlaybookContent({
  onCitationClick,
  initialQuestion,
}: {
  onCitationClick?: () => void;
  initialQuestion?: string;
}) {
  const [question, setQuestion] = useState(initialQuestion ?? "");
  const [groupKey, setGroupKey] = useState<string | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [submittedQuestion, setSubmittedQuestion] = useState<string | null>(null);
  const ask = usePlaybookConversation(groupKey);
  const { result, turns } = ask;
  const latestTurn = turns[turns.length - 1];
  const completedAnswer = !ask.isPending && !ask.isError && submittedQuestion !== null &&
    latestTurn?.question === submittedQuestion ? latestTurn.result : null;

  useEffect(() => {
    setHistoryOpen(false);
    setSubmittedQuestion(null);
  }, [groupKey]);

  const [, navigate] = useLocation();
  const [showFirstOpenNote, setShowFirstOpenNote] = useState(() => {
    try {
      return !window.localStorage.getItem("opsfix-ask-first-open-seen");
    } catch {
      return false;
    }
  });
  const dismissFirstOpenNote = () => {
    setShowFirstOpenNote(false);
    try {
      window.localStorage.setItem("opsfix-ask-first-open-seen", "1");
    } catch {
      // storage unavailable; note simply shows again next open
    }
  };

  const submit = async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed || ask.isPending || !ask.ready) return;
    // Basics routing (Direction #2 proof): a process question lands on
    // the operation card, not a document dump — "deposit" opens the
    // Sales Step 4 Deposit card; "Compass" returns the one Compass door.
    const words = trimmed.toLowerCase().split(/[^a-z]+/).filter((w) => w.length > 3);
    const hit = searchBasics(trimmed)[0] ??
      words.map((w) => searchBasics(w)[0]).find(Boolean);
    if (hit && (hit.id.startsWith("step-") || hit.id === "compass")) {
      onCitationClick?.();
      navigate(hit.href);
      return;
    }
    setSubmittedQuestion(trimmed);
    setHistoryOpen(false);
    await ask.submit(trimmed);
  };

  // Tapping a narrowing choice continues the flow: category/topic choices
  // extend the path; a title choice (key "article:<id>") picks that entry
  // and the server serves it verbatim.
  const submitNarrowingChoice = async (narrowing: AssistantNarrowing, choice: AssistantNarrowingChoice) => {
    if (ask.isPending || !ask.ready) return;
    setSubmittedQuestion(choice.label);
    setHistoryOpen(false);
    const isPick = choice.key.startsWith("article:");
    await ask.submit(choice.label, {
      rootQuestion: narrowing.rootQuestion,
      path: isPick ? narrowing.path : [...narrowing.path, choice.key],
      ...(isPick ? { pickArticleId: Number(choice.key.slice("article:".length)) } : {}),
    });
  };

  // When opened with a prefilled question (e.g. from the browser extension's
  // in-page box passing ?q=...), ask it automatically, exactly once.
  const autoRan = useRef(false);
  useEffect(() => {
    if (autoRan.current) return;
    const q = (initialQuestion ?? "").trim();
    if (q && ask.ready) {
      autoRan.current = true;
      submit(q);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialQuestion, ask.ready]);

  const reset = () => {
    setQuestion("");
    inputRef.current?.focus();
  };
  const inputRef = useRef<HTMLTextAreaElement>(null);

  return (
    <div className="min-h-0 space-y-4 overflow-y-auto pr-1">
      {showFirstOpenNote ? (
        <div className="rounded-xl border bg-card px-4 py-3 text-sm shadow-sm" role="note">
          <p className="font-medium">First time here?</p>
          <p className="mt-1 text-muted-foreground">
            Start at The Basics — tap your position on the circle and follow
            its arrow, step by step. Ask a process question here (for
            example, &ldquo;how do I take a deposit&rdquo;) and Ask takes you
            straight to that step. The browser extension puts Ask one click
            away while you work.
          </p>
          <button
            type="button"
            onClick={dismissFirstOpenNote}
            className="mt-2 rounded-md border px-2.5 py-1 text-xs font-medium hover:bg-muted"
          >
            Got it
          </button>
        </div>
      ) : null}
      <div className="sticky top-0 z-10 space-y-3 bg-background pb-3">
        <Textarea
          ref={inputRef}
          autoFocus
          aria-label="New question"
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
                groupKey === g.key ? { backgroundColor: g.color } : undefined
              }
            >
              {g.label}
            </button>
          ))}
          <Button
            size="sm"
            className="ml-auto"
            onClick={() => submit(question)}
            disabled={ask.isPending || !ask.ready || !question.trim()}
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

      {!result && !ask.isPending && turns.length === 0 && ask.ready && (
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
          <ExtensionInstallCard />
        </div>
      )}

      {(!ask.ready && !ask.isError || ask.isPending) && (
        <div className="flex items-center gap-3 text-sm text-muted-foreground py-6">
          <Loader2 className="h-4 w-4 animate-spin" />
          {!ask.ready ? "Restoring conversation..." : result?.answer ? "Writing answer..." : "Searching our standards and writing the path..."}
        </div>
      )}

      {ask.isError &&
        (ask.error instanceof ApiError && ask.error.status === 402 ? (
          <div className="rounded-lg border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            Your free trial has ended, so Ask the Playbook is paused for your
            organization. An owner can reactivate it from the{" "}
            <a
              href={`${import.meta.env.BASE_URL}billing`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold underline underline-offset-2"
            >
              Billing page
            </a>
            .
          </div>
        ) : (
          <div className="rounded-lg border border-destructive/40 bg-destructive/5 px-4 py-3 text-sm text-destructive">
            Something went wrong reaching the assistant. Please try again.
          </div>
        ))}

      {(result || completedAnswer) && (
        <PlaybookAnswer
          result={(result || completedAnswer)!}
          onCitationClick={onCitationClick}
          onNarrowingChoice={submitNarrowingChoice}
        />
      )}
      {turns.length > 0 && !ask.isPending && (
        <Button variant="outline" size="sm" onClick={reset}>Ask a follow-up</Button>
      )}
      {turns.length > 0 && (
        <div className="border-t pt-3">
          <Button
            variant="ghost"
            size="sm"
            aria-expanded={historyOpen}
            aria-controls="playbook-question-history"
            onClick={() => setHistoryOpen((open) => !open)}
          >
            <History className="mr-2 h-4 w-4" />
            History ({turns.length})
            <ChevronDown className={`ml-2 h-4 w-4 transition-transform ${historyOpen ? "rotate-180" : ""}`} />
          </Button>
          {historyOpen && (
            <div id="playbook-question-history" className="mt-3 space-y-4">
              {turns.map((turn, index) => (
                <section key={index} className="space-y-3 border-b pb-4">
                  <div className="rounded-lg bg-muted px-4 py-3 text-sm font-medium">{turn.question}</div>
                  <PlaybookAnswer result={turn.result} onCitationClick={onCitationClick} />
                </section>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function PlaybookAnswer({ result, onCitationClick, onNarrowingChoice }: {
  result: AssistantAnswer;
  onCitationClick?: () => void;
  onNarrowingChoice?: (narrowing: AssistantNarrowing, choice: AssistantNarrowingChoice) => void;
}) {
  const cleanAnswer = stripCitationMarkers(result.answer);
  return (
        <div className="space-y-4">
          {result.correctedWords && (
            <p className="text-sm text-muted-foreground">
              Showing results for <strong>“{result.correctedWords}”</strong>.
            </p>
          )}
          {result.narrowing && onNarrowingChoice && result.narrowing.choices.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {result.narrowing.choices.map((choice) => (
                <button
                  key={choice.key}
                  type="button"
                  onClick={() => onNarrowingChoice(result.narrowing!, choice)}
                  className="rounded-full border px-3.5 py-1.5 text-sm hover:border-primary/50 hover:bg-muted/40 transition-colors"
                >
                  {choice.label}
                  {choice.count > 1 ? ` (${choice.count})` : ""}
                </button>
              ))}
            </div>
          )}
          {result.answer && <div className="rounded-xl border bg-card p-5">
            {result.citations.length > 0 && (
              <span className="mb-3 inline-flex rounded-full bg-emerald-100 px-2 py-1 text-xs font-medium text-emerald-900">
                Playbook
              </span>
            )}
            <div className="text-sm text-foreground">
              <ReactMarkdown components={MARKDOWN_COMPONENTS}>
                {cleanAnswer}
              </ReactMarkdown>
            </div>
          </div>}

          {result.attachments.filter((a) => isImageUrl(a.url)).length > 0 && (
            <div className="space-y-3">
              {result.attachments
                .filter((a) => isImageUrl(a.url))
                .map((a, i) => (
                  <figure
                    key={`${a.url}-${i}`}
                    className="rounded-xl border bg-card overflow-hidden"
                  >
                    <a
                      href={`${import.meta.env.BASE_URL}${a.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      title="Open full size"
                    >
                      <img
                        src={`${import.meta.env.BASE_URL}${a.url}`}
                        alt={a.name}
                        loading="lazy"
                        className="w-full h-auto"
                      />
                    </a>
                    <figcaption className="px-4 py-2 text-xs text-muted-foreground border-t">
                      {a.name}
                    </figcaption>
                  </figure>
                ))}
            </div>
          )}

          {result.attachments.filter((a) => !isImageUrl(a.url)).length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Reference files
              </div>
              <div className="space-y-1.5">
                {result.attachments
                  .filter((a) => !isImageUrl(a.url))
                  .map((a, i) => (
                    <a
                      key={`${a.url}-${i}`}
                      href={`${import.meta.env.BASE_URL}${a.url}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-start gap-2 rounded-lg border px-3 py-2 text-sm hover:border-primary/50 hover:bg-muted/40 transition-colors"
                    >
                      <Download className="h-4 w-4 mt-0.5 text-muted-foreground shrink-0" />
                      <span className="font-medium">{a.name}</span>
                    </a>
                  ))}
              </div>
            </div>
          )}

          {result.citations.length > 0 && (
            <div className="space-y-2">
              <div className="text-xs font-medium text-muted-foreground uppercase tracking-wide">
                Tap to read the full standard
              </div>
              <div className="grid sm:grid-cols-2 gap-2">
                {result.citations.map((c, i) => {
                  const color = SOURCE_COLORS[i % SOURCE_COLORS.length];
                  return (
                    <div key={`${c.articleId}-${i}`} className="h-full">
                    <Link
                      href={`/knowledge/${c.articleId}`}
                      onClick={() => onCitationClick?.()}
                      className="block rounded-xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
                    >
                      <div
                        className={`group flex items-center gap-3 rounded-xl border ${color.border} ${color.bg} px-4 py-3 transition-colors cursor-pointer`}
                      >
                        <FileText
                          className={`h-5 w-5 shrink-0 ${color.icon}`}
                        />
                        <div className="min-w-0 flex-1">
                          <div
                            className={`text-sm font-semibold truncate ${color.title}`}
                          >
                            {c.source}
                          </div>
                          {c.heading ? (
                            <div className="text-xs text-muted-foreground truncate">
                              {c.heading}
                            </div>
                          ) : null}
                        </div>
                        <ArrowRight
                          className={`h-4 w-4 shrink-0 ${color.icon} opacity-0 group-hover:opacity-100 transition-opacity`}
                        />
                      </div>
                    </Link>
                    {c.pdfPageUrl && c.pdfPage && (
                      <a
                        href={`${import.meta.env.BASE_URL}${c.pdfPageUrl}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-1 inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                        aria-label={`Open PDF page ${c.pdfPage} for ${c.heading}`}
                      >
                        <FileText className="h-3.5 w-3.5" />
                        Open PDF page
                      </a>
                    )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}


        </div>
  );
}
