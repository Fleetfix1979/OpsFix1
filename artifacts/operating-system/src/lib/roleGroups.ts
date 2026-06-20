import { Crown, ClipboardList, Headset, Wrench, type LucideIcon } from "lucide-react";

export type GroupKey = "leadership" | "management" | "sales" | "technicians";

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
}

export const ROLE_GROUPS: RoleGroup[] = [
  {
    key: "leadership",
    label: "Leadership",
    tagline: "Vision, P&L, and the standard",
    color: "#7c3aed",
    tint: "#ede9fe",
    icon: Crown,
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
    focus: [
      "Lead the morning meeting sequence",
      "Own the P&L, close ratio, ARO, and hours billed",
      "Audit estimates and enforce the 3Cs",
      "Hiring, training, discipline, and parts flow",
    ],
  },
  {
    key: "sales",
    label: "Sales",
    tagline: "Own the customer, close the work",
    color: "#d97706",
    tint: "#fef3c7",
    icon: Headset,
    focus: [
      "Manage the board: 15 / 60 / 10-minute rules",
      "Follow the Rules of Engagement for ticket ownership",
      "Convert tech notes into clean 3Cs estimates",
      "Own each ticket from greeting to final payment",
    ],
  },
  {
    key: "technicians",
    label: "Technicians",
    tagline: "Diagnose, repair, document",
    color: "#0d9488",
    tint: "#ccfbf1",
    icon: Wrench,
    focus: [
      "Complete digital inspections within board time limits",
      "Self-build parts and labor estimates in Tekmetric",
      "Document every line in the 3Cs format with priority",
      "Defer all customer questions to the advisor team",
    ],
  },
];

export function getGroup(key: string): RoleGroup | undefined {
  return ROLE_GROUPS.find((g) => g.key === key);
}
