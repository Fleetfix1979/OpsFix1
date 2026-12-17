import { AuditGate } from "@/flow/audit-gate";

/** Knowledge entry — behind the audit gate (Direction #2, item 5). */
export default function KnowledgeDetail() {
  return <AuditGate title="Knowledge" />;
}
