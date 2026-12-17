import { AuditGate } from "@/flow/audit-gate";

/**
 * Knowledge — OpsFix Direction #2, items 5+8: unreviewed Knowledge
 * entries show only the audit notice. Tool logins live in Apps only;
 * Knowledge's "Shop Tools & Logins" copy is removed.
 */
export default function Knowledge() {
  return <AuditGate title="Knowledge" />;
}
