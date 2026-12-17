/**
 * Unreviewed gate — OpsFix Direction #2, item 5 (Sean's hard rule).
 * Anything Sean has not reviewed shows ONLY this notice. Applies to
 * sections, Playbooks, and Knowledge entries. Only reviewed-and-ruled
 * items go live in new form. Memos is unreviewed and sits behind this
 * gate (Pinned Memos card included).
 */
export const AUDIT_NOTICE =
  "This section is currently being audited. Once it is, it will become live. Until then, refer to the Basics.";

export function AuditGate({ title }: { title?: string }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-8">
      {title ? (
        <h1 className="font-serif text-3xl font-bold">{title}</h1>
      ) : null}
      <p
        role="status"
        className="mt-4 rounded-xl border bg-card px-4 py-4 shadow-sm"
      >
        {AUDIT_NOTICE}
      </p>
    </main>
  );
}

export function AuditNotice() {
  return (
    <p role="status" className="rounded-xl border bg-card px-4 py-4 shadow-sm">
      {AUDIT_NOTICE}
    </p>
  );
}
