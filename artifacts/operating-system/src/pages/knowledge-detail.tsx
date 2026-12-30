import { useEffect, useState } from "react";
import { useParams } from "wouter";
import { AuditGate } from "@/flow/audit-gate";

type Entry = { id: number; title: string; body: string; approved: boolean };

export default function KnowledgeDetail() {
  const { id } = useParams();
  const [entry, setEntry] = useState<Entry | null | undefined>(undefined);
  useEffect(() => {
    fetch(`/api/knowledge/${id}`, { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setEntry(d && d.approved ? d : null))
      .catch(() => setEntry(null));
  }, [id]);
  if (entry === undefined) return <main className="mx-auto max-w-3xl px-4 py-8 text-lg">Loading…</main>;
  if (!entry) return <AuditGate title="Knowledge" />;
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="font-serif text-3xl font-bold">{entry.title}</h1>
      <div className="mt-6 whitespace-pre-wrap text-lg leading-relaxed">{entry.body}</div>
    </main>
  );
}
