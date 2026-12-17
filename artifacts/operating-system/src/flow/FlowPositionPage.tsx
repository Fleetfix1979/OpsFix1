import { useEffect, useState } from "react";
import { Link } from "wouter";
import { useGetMe } from "@workspace/api-client-react";
import { Spinner } from "@/components/ui/spinner";
import {
  flowPositionById,
  stepHash,
  IF_YOU_DONT,
  IF_YOU_DONT_PAGE_LINE,
  type FlowBlock,
  type FlowStep,
} from "./flow-data";
import CompassSection from "./CompassSection";

/**
 * One position page — Direction #1 Phase 1.
 * A running arrow: one solid bold arrow split into segments, one per step,
 * each segment numbered and word-labeled (never color alone). Tapping a
 * segment opens that step's process in the panel below; the previous step
 * collapses; one step open at a time. Steps are deep-linkable by URL hash
 * (e.g. /flow/sales#step-4-deposit) so a link can land on one exact step.
 * Every step panel carries the standard "If You Don't" block exactly as
 * worded in FLOW-SOURCE.md.
 */

const SEGMENT_FILLS = [
  "#2563eb", "#0891b2", "#059669", "#65a30d", "#d97706",
  "#ea580c", "#dc2626", "#db2777", "#7c3aed", "#4f46e5",
];

function Blocks({ blocks }: { blocks: FlowBlock[] }) {
  return (
    <div className="space-y-3">
      {blocks.map((block, i) => {
        switch (block.kind) {
          case "heading":
            return (
              <h3 key={i} className="pt-1 text-base font-bold">
                {block.text}
              </h3>
            );
          case "lines":
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-5">
                {block.lines.map((line, j) => (
                  <li key={j}>{line}</li>
                ))}
              </ul>
            );
          case "slot":
            return (
              <p
                key={i}
                className="rounded-lg border border-dashed bg-muted/50 px-4 py-3 font-medium"
              >
                {block.label}
              </p>
            );
          case "pointer":
            return (
              <p key={i}>
                {block.href.startsWith("http") ? (
                  <a
                    href={block.href}
                    target="_blank"
                    rel="noreferrer"
                    className="font-semibold text-primary underline"
                  >
                    {block.text}
                  </a>
                ) : (
                  <Link href={block.href}>
                    <a className="font-semibold text-primary underline">
                      {block.text}
                    </a>
                  </Link>
                )}
              </p>
            );
          case "note":
            return (
              <p key={i} className="rounded-lg bg-muted/50 px-4 py-3">
                {block.text}
              </p>
            );
        }
      })}
    </div>
  );
}

function IfYouDont() {
  return (
    <section aria-label="If You Don't" className="mt-6 rounded-xl border-2 border-destructive/60 bg-destructive/5 px-4 py-4">
      <h3 className="font-bold">If You Don&apos;t</h3>
      <p className="mt-2">{IF_YOU_DONT}</p>
      <p className="mt-2 font-medium">{IF_YOU_DONT_PAGE_LINE}</p>
    </section>
  );
}

export default function FlowPositionPage({ positionId }: { positionId: string }) {
  const position = flowPositionById(positionId);
  const { data: me, isLoading } = useGetMe();
  const [openStepId, setOpenStepId] = useState<string | null>(null);

  // Deep-link: open the step named in the URL hash, on load and on change.
  useEffect(() => {
    if (!position) return;
    const applyHash = () => {
      const hash = window.location.hash.replace(/^#/, "");
      const step = position.steps.find((s) => stepHash(s) === hash);
      if (step) setOpenStepId(step.id);
    };
    applyHash();
    window.addEventListener("hashchange", applyHash);
    return () => window.removeEventListener("hashchange", applyHash);
  }, [position]);

  if (!position) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <h1 className="font-serif text-2xl font-bold">Position not found</h1>
        <p className="mt-3">
          <Link href="/"><a className="font-semibold text-primary underline">Back to the circle</a></Link>
        </p>
      </main>
    );
  }

  // Leadership and Managers are login-blocked to Sean only for now
  // (FLOW-SOURCE.md). Sean is the organization owner; the gate is the
  // owner role. Everyone else sees the notice, not the content.
  if (position.seanOnly) {
    if (isLoading) {
      return (
        <main className="flex justify-center px-4 py-16">
          <Spinner className="h-8 w-8 text-primary" />
        </main>
      );
    }
    if (me?.role !== "owner") {
      return (
        <main className="mx-auto w-full max-w-3xl px-4 py-8">
          <p>
            <Link href="/"><a className="font-semibold text-primary underline">← The Basics</a></Link>
          </p>
          <h1 className="mt-4 font-serif text-3xl font-bold">{position.label}</h1>
          <p className="mt-4 rounded-xl border bg-card px-4 py-4 shadow-sm">
            {position.seanOnlyNotice}
          </p>
        </main>
      );
    }
  }

  const openStep: FlowStep | undefined = position.steps.find((s) => s.id === openStepId);

  const toggleStep = (step: FlowStep) => {
    if (openStepId === step.id) {
      setOpenStepId(null);
      window.history.replaceState(null, "", window.location.pathname + window.location.search);
    } else {
      setOpenStepId(step.id);
      window.history.replaceState(null, "", `#${stepHash(step)}`);
    }
  };

  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-8">
      <p>
        <Link href="/"><a className="font-semibold text-primary underline">← The Basics</a></Link>
      </p>
      <h1 className="mt-3 font-serif text-3xl font-bold">{position.label}</h1>

      {position.seanOnlyNotice && (
        <p className="mt-3 rounded-xl border bg-card px-4 py-3 shadow-sm">
          {position.seanOnlyNotice}
        </p>
      )}

      {position.standingNotes && position.standingNotes.length > 0 && (
        <section aria-label="Standing notes" className="mt-4 rounded-xl border bg-card px-4 py-3 shadow-sm">
          <ul className="list-disc space-y-1.5 pl-5">
            {position.standingNotes.map((note, i) => (
              <li key={i}>{note}</li>
            ))}
          </ul>
        </section>
      )}

      {/* The running arrow: one solid bold arrow split into numbered,
          word-labeled segments, one per step. */}
      <nav aria-label={`${position.label} steps`} className="mt-6">
        <ol className="flex flex-wrap gap-y-2">
          {position.steps.map((step, i) => {
            const isOpen = openStepId === step.id;
            const fill = SEGMENT_FILLS[i % SEGMENT_FILLS.length];
            return (
              <li key={step.id} className="flex">
                <button
                  type="button"
                  onClick={() => toggleStep(step)}
                  aria-expanded={isOpen}
                  aria-controls={`flow-panel-${step.id}`}
                  className={`flex min-h-14 items-center gap-2 py-2 pr-5 text-left font-bold text-white transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 ${
                    i === 0 ? "pl-4" : "pl-7"
                  } ${isOpen ? "ring-4 ring-foreground/70 ring-inset" : ""}`}
                  style={{
                    backgroundColor: fill,
                    clipPath:
                      i === position.steps.length - 1
                        ? "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%, 18px 50%)"
                        : "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%, 18px 50%)",
                    ...(i === 0
                      ? { clipPath: "polygon(0 0, calc(100% - 18px) 0, 100% 50%, calc(100% - 18px) 100%, 0 100%)" }
                      : {}),
                  }}
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-white/25 text-sm">
                    {step.number}
                  </span>
                  <span>{step.label}</span>
                </button>
              </li>
            );
          })}
        </ol>
      </nav>

      {openStep ? (
        <article
          id={`flow-panel-${openStep.id}`}
          aria-label={`Step ${openStep.number}: ${openStep.label}`}
          className="mt-6 rounded-2xl border bg-card px-5 py-5 shadow-sm"
        >
          <h2 className="font-serif text-2xl font-bold">
            Step {openStep.number} — {openStep.label}
          </h2>
          <div className="mt-4">
            <Blocks blocks={openStep.blocks} />
          </div>

          {openStep.slices?.map((slice) => (
            <section
              key={slice.id}
              aria-label={slice.label}
              className="mt-5 rounded-xl border-l-8 border-primary bg-muted/40 px-4 py-4"
            >
              <h3 className="font-bold">{slice.label}</h3>
              <div className="mt-2">
                <Blocks blocks={slice.blocks} />
              </div>
            </section>
          ))}

          <IfYouDont />
        </article>
      ) : (
        <p className="mt-6 rounded-xl border bg-card px-4 py-4 text-muted-foreground shadow-sm">
          Tap a numbered segment on the arrow to open that step.
        </p>
      )}

      {position.id === "leadership" ? (
        <section aria-label="Projects" className="mt-6 rounded-2xl border bg-card px-5 py-5 shadow-sm">
          <h2 className="font-serif text-2xl font-bold">Projects</h2>
          <p className="mt-2">
            The project tracker sits behind Leadership — IDS to-dos live there.
          </p>
          <p className="mt-3">
            <Link href="/projects">
              <a className="font-semibold text-primary underline">Open Projects</a>
            </Link>
          </p>
        </section>
      ) : null}

      {position.id === "sales" || position.id === "parts" || position.id === "managers" ? (
        <p className="mt-6 text-sm font-medium">
          <Link href="/standards/front-of-house-guidelines">
            <a className="text-primary underline">Front of House Guidelines</a>
          </Link>
          {" · "}
          <Link href="/standards/company-standards">
            <a className="text-primary underline">Company Standards</a>
          </Link>
        </p>
      ) : null}
      {position.id === "technicians" ? (
        <p className="mt-6 text-sm font-medium">
          <Link href="/standards/technician-standards">
            <a className="text-primary underline">Technician Standards</a>
          </Link>
          {" · "}
          <Link href="/standards/company-standards">
            <a className="text-primary underline">Company Standards</a>
          </Link>
        </p>
      ) : null}

      {position.sections?.map((section) => (
        <section
          key={section.id}
          aria-label={section.label}
          className="mt-6 rounded-2xl border bg-card px-5 py-5 shadow-sm"
        >
          <h2 className="font-serif text-2xl font-bold">{section.label}</h2>
          <div className="mt-4">
            <Blocks blocks={section.blocks} />
          </div>
        </section>
      ))}

      {/* Compass below the Basics on the same page, every position
          (Direction #2 items 3-4). Compass is not a Basics step. */}
      <CompassSection positionId={position.id} positionLabel={position.label} />
    </main>
  );
}
