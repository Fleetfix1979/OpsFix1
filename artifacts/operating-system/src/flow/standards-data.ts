/**
 * The three families the audit missed — OpsFix Direction #2, item 11.
 * Content is FLOW-SOURCE.md verbatim (Sean's Dec 15, 2026 dictations).
 * No rewording, no invented content. A panel whose content is not in the
 * source stays an honestly labeled empty slot.
 */
import type { FlowBlock } from "./flow-data";

export interface StandardsView {
  id: string;
  label: string;
  audience: string;
  anchor?: string;
  sections: { id: string; label: string; blocks: FlowBlock[] }[];
}

const slot = (label: string): FlowBlock[] => [
  { kind: "slot", label: `${label} — content to be dictated / mined from the existing updated processes (FLOW-SOURCE.md).` },
];

export const STANDARDS_VIEWS: StandardsView[] = [
  {
    id: "front-of-house-guidelines",
    label: "Front of House Guidelines",
    audience: "Shared Managers / Sales / Parts view",
    anchor:
      "Always refer to The Basics of the Way. Mastering the basics every day masters our process.",
    sections: [
      {
        id: "payment-acceptance",
        label: "Payment Acceptance",
        blocks: [
          {
            kind: "lines",
            lines: [
              "Trucking-company cards ONLY on approved accounts like Penske/MWS; all others RoadSync + charge the fee.",
            ],
          },
        ],
      },
      { id: "deposits", label: "Deposits", blocks: [{ kind: "pointer", text: "Deposits live in the Basics — Sales, Step 4 Deposit.", href: "/flow/sales#step-4-deposit" }] },
      { id: "discounts", label: "Discounts", blocks: slot("Discounts") },
      {
        id: "refunds",
        label: "Refunds",
        blocks: [
          {
            kind: "lines",
            lines: [
              "NO refunds; credit on account only.",
              "Authorized repairs + parts ordered = customer pays for what they authorized; labor not charged if the repair hasn't started, but parts must be compensated, period.",
              "Simple ordered part that doesn't fit on test fit (e.g. a wheel) = exchange for a like item.",
              "TIRES: only warranty is our road hazard / tire protection plan; all other claims incl. treadwear go to the manufacturer, tires must be off the vehicle, proven rotation record + twice-a-year alignment checks + at least one alignment required.",
              "Road hazard excludes sidewall damage and run-flats. Operating TPMS expected.",
              "Manager discretion applies; Store Manager may spend up to $350 to take care of the customer.",
            ],
          },
        ],
      },
      {
        id: "loaner-cars",
        label: "Loaner Cars",
        blocks: [
          {
            kind: "lines",
            lines: [
              "Free, but fuel returns at the same level or minimum $5/gallon refill charge; cleaning + damage fees apply, no waiving out of sympathy.",
              "Loaners owned by an OUTSIDE company, shop pays rent + damages, uncharged damage comes out of O'Bryan's budget and the bonus/commission fund.",
            ],
          },
        ],
      },
      { id: "customer-supplied-parts", label: "Customer-Supplied Parts", blocks: slot("Customer-Supplied Parts") },
      { id: "customer-problems", label: "Customer Problems (Make It Happen)", blocks: slot("Customer Problems (Make It Happen)") },
      { id: "storage-fees", label: "Storage Fees", blocks: slot("Storage Fees") },
      { id: "courier", label: "Courier", blocks: slot("Courier") },
      { id: "diagnostics-estimates", label: "Diagnostics & Estimates", blocks: slot("Diagnostics & Estimates") },
      { id: "penske-jobs", label: "Penske Jobs", blocks: slot("Penske Jobs") },
      { id: "road-service", label: "Road Service", blocks: slot("Road Service") },
    ],
  },
  {
    id: "company-standards",
    label: "Company Standards",
    audience: "All staff",
    sections: [
      {
        id: "standards",
        label: "Company Standards",
        blocks: [
          {
            kind: "lines",
            lines: [
              "1-3-1 RULE: one problem, three solutions, pick the easiest, go. Follow the process = praised, never punished. Veer off process = written up.",
              "HOURS: all staff 7:30 AM-5:00 PM; front of house (parts + advisors) to 5:30 PM; manager to 6:00 PM. Owner lunch varies 1 hr to rest of day by workflow.",
              "BREAKS: FOH = 15-min morning break, 30-min lunch, 15-min afternoon break. Flat-rate techs: lunch not required, may eat on the go.",
              "OVERTIME: clock rules apply to all positions; ALL overtime approved in advance.",
              "PAYROLL: semi-monthly, 2 checks/month; hours submitted EOD on the 15th and 30th/31st. Payday rule: period ends Fri -> paid Mon; Sat -> Mon; Sun -> Fri. Processing time; \"stress free, not convenient.\"",
              "DAYS OFF: request 3 weeks in advance; no sick time for a planned day off without PTO; PTO = vacation; used-up PTO = vacation not approved.",
              "BENEFITS/PROBATION: most benefits 60 days, some 90. Write-up in first 90 extends probation +30 days, repeating until a clean 90 days.",
              "DELEGATION: Store Manager delegates down; technicians cannot delegate up; Parts Assistant/FCA can ask to delegate to QC, usually approved.",
            ],
          },
        ],
      },
    ],
  },
  {
    id: "technician-standards",
    label: "Technician Standards",
    audience: "Technicians",
    sections: [
      {
        id: "standards",
        label: "Technician Standards",
        blocks: [
          {
            kind: "lines",
            lines: [
              "TECH LEARNING: self-learning via ShopCoach/KB; conferences typically 50/50 cost split.",
              "TECH BILLED HOURS: minimum 32 billed hrs/week = 80% of hours present.",
              "TECH PREP: look up repair + special tools BEFORE estimating; check if shop has them, note it; send needs up with advisor.",
              "TOOLS: small hand tools under $100 = technician's own. Shop supplies NO hand/air/impact tools, sockets, wrenches. Must arrive with fully stocked 4-5 drawer roll-around cart or full toolbox, roll-around no exceptions, no handheld/bag.",
              "ON-CALL: rotates among available techs; after-hours forwards to on-call team, first answer gets it, rolls down the chain; if it reaches Sean, typically cannot accept unless easy + no impact on his morning duties.",
              "QC DUTIES (under Technicians): loaner check-ins (cleanliness standard, fuel refilled, always clean when required), all company vehicles/property maintained and clean, every customer touch point EXCEPT front customer bathroom (= Parts Assistant / Front Counter Assistant, same role).",
              "At ALL stages the technician keeps notes updated on what they found — Concern, Cause, Correction (the 3 C's).",
            ],
          },
          { kind: "pointer", text: "The Technicians Basics arrow", href: "/flow/technicians" },
        ],
      },
    ],
  },
];

export function standardsViewById(id: string): StandardsView | undefined {
  return STANDARDS_VIEWS.find((v) => v.id === id);
}
