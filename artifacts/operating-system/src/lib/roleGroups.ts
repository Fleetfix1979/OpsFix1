import { Crown, ClipboardList, Headset, Package, Wrench, type LucideIcon } from "lucide-react";

/**
 * The 5 Basics positions — OpsFix Direction #2, item 10.
 * Role Wheel and Team group pages run on these five; Parts appears
 * everywhere the other four positions do. Keys keep the existing data
 * values ("management" = Managers) so stored groupKey data still matches;
 * "parts" is the new key.
 */
export type GroupKey = "sales" | "parts" | "technicians" | "leadership" | "management";

export interface RoleGroup {
  key: GroupKey;
  label: string;
  tagline: string;
  /** Solid hex color used for the SVG wheel segment. */
  color: string;
  /** Lighter tint used for hover / backgrounds. */
  tint: string;
  icon: LucideIcon;
  /** What this group should focus on when they open their view. */
  focus: string[];
  /** Basics position id for this group (flow-data). */
  positionId: string;
}

export const ROLE_GROUPS: RoleGroup[] = [
  {
    key: "sales",
    label: "Sales",
    tagline: "Own the customer, close the work",
    color: "#d97706",
    tint: "#fef3c7",
    icon: Headset,
    positionId: "sales",
    focus: [
      "Manage the board: 15 / 60 / 10-minute rules",
      "Follow the Rules of Engagement for ticket ownership",
      "Convert tech notes into clean 3Cs estimates",
      "Own each ticket from greeting to final payment",
    ],
  },
  {
    key: "parts",
    label: "Parts",
    tagline: "Right part, checked in, on the board",
    color: "#059669",
    tint: "#d1fae5",
    icon: Package,
    positionId: "parts",
    focus: [
      "Receive & check: sourcing, availability, cost",
      "Parts sheet on the clipboard, every job",
      "Check parts in and signal the tech: clipboard on the stack, magnet to WIP",
      "Maintain the board during the day",
    ],
  },
  {
    key: "technicians",
    label: "Technicians",
    tagline: "Diagnose, repair, document",
    color: "#0d9488",
    tint: "#ccfbf1",
    icon: Wrench,
    positionId: "technicians",
    focus: [
      "Complete digital inspections within board time limits",
      "Self-build parts and labor estimates in Tekmetric",
      "Document every line in the 3Cs format with priority",
      "Defer all customer questions to the advisor team",
    ],
  },
  {
    key: "leadership",
    label: "Leadership",
    tagline: "Vision, P&L, and the standard",
    color: "#7c3aed",
    tint: "#ede9fe",
    icon: Crown,
    positionId: "leadership",
    focus: [
      "Company vision, culture, and long-term goals",
      "Overall financial health above the store P&L",
      "Holding management accountable to KPIs",
      "Protecting brand reputation and the standard",
    ],
  },
  {
    key: "management",
    label: "Managers",
    tagline: "Run the floor and the numbers",
    color: "#2563eb",
    tint: "#dbeafe",
    icon: ClipboardList,
    positionId: "managers",
    focus: [
      "Lead the morning meeting sequence",
      "Own the P&L, close ratio, ARO, and hours billed",
      "Audit estimates and enforce the 3Cs",
      "Hiring, training, discipline, and parts flow",
    ],
  },
];

export function getGroup(key: string): RoleGroup | undefined {
  return ROLE_GROUPS.find((g) => g.key === key);
}

/** Basics position id -> role group key (Compass record per position). */
export function groupKeyForPosition(positionId: string): GroupKey | undefined {
  return ROLE_GROUPS.find((g) => g.positionId === positionId)?.key;
}
