import { Link } from "wouter";
import { standardsViewById } from "@/flow/standards-data";
import type { FlowBlock } from "@/flow/flow-data";

/**
 * Standards views off the Basics home — OpsFix Direction #2, item 11:
 * Front of House Guidelines (Managers/Sales/Parts), Company Standards
 * (all staff), Technician Standards. Content verbatim from
 * FLOW-SOURCE.md; empty slots stay labeled.
 */
function Blocks({ blocks }: { blocks: FlowBlock[] }) {
  return (
    <div className="space-y-3">
      {blocks.map((block, i) => {
        switch (block.kind) {
          case "heading":
            return <h3 key={i} className="pt-1 text-base font-bold">{block.text}</h3>;
          case "lines":
            return (
              <ul key={i} className="list-disc space-y-1.5 pl-5">
                {block.lines.map((line, j) => <li key={j}>{line}</li>)}
              </ul>
            );
          case "slot":
            return (
              <p key={i} className="rounded-lg border border-dashed bg-muted/50 px-4 py-3 font-medium">
                {block.label}
              </p>
            );
          case "pointer":
            return (
              <p key={i}>
                <Link href={block.href}>
                  <a className="font-semibold text-primary underline">{block.text}</a>
                </Link>
              </p>
            );
          case "note":
            return <p key={i} className="rounded-lg bg-muted/50 px-4 py-3">{block.text}</p>;
        }
      })}
    </div>
  );
}

export default function BasicsStandards({ viewId }: { viewId: string }) {
  const view = standardsViewById(viewId);
  if (!view) {
    return (
      <main className="mx-auto w-full max-w-3xl px-4 py-8">
        <h1 className="font-serif text-2xl font-bold">Not found</h1>
        <p className="mt-3">
          <Link href="/"><a className="font-semibold text-primary underline">Back to The Basics</a></Link>
        </p>
      </main>
    );
  }
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <p>
        <Link href="/"><a className="font-semibold text-primary underline">← The Basics</a></Link>
      </p>
      <h1 className="mt-3 font-serif text-3xl font-bold">{view.label}</h1>
      <p className="mt-1 text-sm text-muted-foreground">{view.audience}</p>
      {view.anchor ? (
        <p className="mt-4 rounded-xl border bg-card px-4 py-3 font-medium shadow-sm">{view.anchor}</p>
      ) : null}
      {view.sections.map((section) => (
        <section
          key={section.id}
          aria-label={section.label}
          className="mt-6 rounded-2xl border bg-card px-5 py-5 shadow-sm"
        >
          <h2 className="font-serif text-xl font-bold">{section.label}</h2>
          <div className="mt-3">
            <Blocks blocks={section.blocks} />
          </div>
        </section>
      ))}
    </main>
  );
}
