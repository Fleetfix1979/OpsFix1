import { useEffect, useState } from "react";

/** Owner-only create path (Sean, Dec 31 2026): file an approved standard in one click.
 *  Non-owners see no button. Server also enforces owner-only on POST /api/knowledge. */
export function NewApprovedStandard({ onFiled }: { onFiled: () => void }) {
  const [isOwner, setIsOwner] = useState(false);
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [audience, setAudience] = useState("");
  const [searchTerms, setSearchTerms] = useState("");
  const [body, setBody] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    fetch("/api/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => setIsOwner(d?.role === "owner"))
      .catch(() => setIsOwner(false));
  }, []);

  if (!isOwner) return null;

  const submit = async () => {
    if (!title.trim() || !audience.trim() || !searchTerms.trim() || !body.trim()) {
      setError("Fill in every box: title, audience, search terms, and body.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      const summary = `Audience: ${audience.trim()} | Search terms: ${searchTerms.trim()}`;
      const res = await fetch("/api/knowledge", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          category: "Approved standards",
          groupKey: null,
          summary,
          body: `${body.trim()}\n\n---\n${summary}`,
        }),
      });
      if (!res.ok) throw new Error(`Server said ${res.status}`);
      setTitle(""); setAudience(""); setSearchTerms(""); setBody("");
      setOpen(false);
      onFiled();
    } catch {
      setError("NOT filed. Check connection and tap File it again.");
    } finally {
      setSaving(false);
    }
  };

  const label = "block text-lg font-bold";
  const input = "mt-1 block min-h-14 w-full rounded-xl border-2 px-4 py-3 text-lg";

  return (
    <div className="mt-6">
      {!open ? (
        <button type="button" onClick={() => setOpen(true)}
          className="min-h-16 w-full rounded-2xl border-2 px-5 py-4 text-left text-lg font-bold shadow-sm">
          + New approved standard
        </button>
      ) : (
        <div className="rounded-2xl border-2 px-5 py-4 shadow-sm">
          <h3 className="text-xl font-bold">New approved standard</h3>
          <div className="mt-4 space-y-4">
            <div><label className={label} htmlFor="nas-title">Title</label>
              <input id="nas-title" className={input} value={title} onChange={(e) => setTitle(e.target.value)} /></div>
            <div><label className={label} htmlFor="nas-audience">Audience</label>
              <input id="nas-audience" className={input} placeholder="Technicians / Parts / Managers" value={audience} onChange={(e) => setAudience(e.target.value)} /></div>
            <div><label className={label} htmlFor="nas-terms">Search terms</label>
              <input id="nas-terms" className={input} placeholder="words staff would type, comma separated" value={searchTerms} onChange={(e) => setSearchTerms(e.target.value)} /></div>
            <div><label className={label} htmlFor="nas-body">Body</label>
              <textarea id="nas-body" className={input} rows={10} value={body} onChange={(e) => setBody(e.target.value)} /></div>
          </div>
          {error ? <p className="mt-4 text-lg font-bold">⚠ {error}</p> : null}
          <div className="mt-4 flex gap-3">
            <button type="button" disabled={saving} onClick={submit}
              className="min-h-16 flex-1 rounded-2xl border-2 px-5 py-4 text-lg font-bold shadow-sm">
              {saving ? "Filing…" : "✓ File it"}
            </button>
            <button type="button" disabled={saving} onClick={() => setOpen(false)}
              className="min-h-16 rounded-2xl border-2 px-5 py-4 text-lg font-bold shadow-sm">
              Cancel
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
