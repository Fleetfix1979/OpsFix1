import { useEffect, useState } from "react";
import { Link } from "wouter";
import { AuditNotice } from "@/flow/audit-gate";
import { NewApprovedStandard } from "@/flow/new-approved-standard";

type Entry = { id: number; title: string; description: string; approved: boolean; knowledgeArticleId: number | null };

/** Gate option 2 (Sean, Dec 30 2026): approved playbooks listed; unreviewed stays gated. */
export default function Playbooks() {
  const [rows, setRows] = useState<Entry[] | null>(null);
  const [reload, setReload] = useState(0);
  useEffect(() => {
    fetch("/api/playbooks", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setRows(Array.isArray(d) ? d.filter((e: Entry) => e.approved) : []))
      .catch(() => setRows([]));
  }, [reload]);
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      <h1 className="font-serif text-3xl font-bold">Playbooks</h1>
      <div className="mt-4"><AuditNotice /></div>
      <NewApprovedStandard onFiled={() => setReload((n) => n + 1)} />
      <h2 className="mt-8 text-xl font-bold">Approved standards</h2>
      {rows === null ? <p className="mt-4 text-lg">Loading…</p> : rows.length === 0 ? (
        <p className="mt-4 text-lg">No approved standards filed yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {rows.map((e) => (
            <li key={e.id}>
              <Link href={e.knowledgeArticleId ? `/knowledge/${e.knowledgeArticleId}` : "/playbooks"}>
                <a className="block rounded-2xl border bg-card px-5 py-4 shadow-sm">
                  <span className="block text-lg font-bold">{e.title}</span>
                  {e.description ? <span className="mt-1 block">{e.description}</span> : null}
                </a>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </main>
  );
}
