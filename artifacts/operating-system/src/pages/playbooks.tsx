import { AuditGate } from "@/flow/audit-gate";

/**
 * Playbooks — OpsFix Direction #2, items 5+7: Playbooks are kept and
 * aligned to the Basics per entry; until an entry is reviewed-and-ruled
 * (and fixed to the Basics where it contradicts a Basics step — never the
 * reverse), it shows only the audit notice. No second process system
 * beside the Basics.
 */
export default function Playbooks() {
  return <AuditGate title="Playbooks" />;
}
