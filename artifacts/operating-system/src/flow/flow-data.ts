/**
 * OpsFix flow navigation content — Direction #1 Phase 1.
 *
 * Source of truth: FLOW-SOURCE.md in the OpsFix1 repo (Sean-approved
 * content record: his posters, Drive documents, and dictations, word for
 * word). Build ONLY from it. No rewording, no paraphrase, no invented
 * steps, numbers, links, or procedures. Slots FLOW-SOURCE.md marks empty /
 * "to be dictated" render as labeled empty slots exactly as marked.
 */

export type FlowBlock =
  | { kind: "heading"; text: string }
  | { kind: "lines"; lines: string[] }
  | { kind: "slot"; label: string }
  | { kind: "pointer"; text: string; href: string }
  | { kind: "note"; text: string };

export interface FlowStep {
  /** Stable id used in the URL hash for deep-linking one exact step. */
  id: string;
  number: number;
  label: string;
  /** Small test-drive style sub-slices that sit with this step. */
  slices?: { id: string; label: string; blocks: FlowBlock[] }[];
  blocks: FlowBlock[];
}

export interface FlowPosition {
  id: string;
  label: string;
  /** Login-blocked to Sean only for now (Leadership, Managers). */
  seanOnly?: boolean;
  seanOnlyNotice?: string;
  standingNotes?: string[];
  steps: FlowStep[];
  /** Extra sections below the arrow (e.g. Writer Manager, Store Manager). */
  sections?: { id: string; label: string; blocks: FlowBlock[] }[];
}

/**
 * The standard "If You Don't" block (Sean, Dec 15, 2026, 8:51 PM — applies
 * to EVERY step, every position). Exact wording from FLOW-SOURCE.md.
 */
export const IF_YOU_DONT =
  "You're failing the customer. You're not following every car, every time, and you are in violation of company standards. Pay more attention to your ShopCoach training and get it drilled in. Repeated misuse will remove you from the bonus structure in ShopCoach until you get it right.";

export const IF_YOU_DONT_PAGE_LINE =
  "This is not something new. This is the basics. You master the basics, and then you keep remastering the basics.";

const SALES: FlowPosition = {
  id: "sales",
  label: "Sales",
  steps: [
    {
      id: "intake",
      number: 1,
      label: "Intake",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Phone greeting: \"Thank you for calling O'Bryan Auto and Diesel, how may I help you?\"",
            "Customer states need.",
            "\"Yes, I can help you with that.\"",
            "Let them spill.",
            "Phone branches: service call / appointment / price shopper.",
            "Price shopper -> Anytime Script or What Makes You Think That script.",
            "When staff go out to get the vehicle information, walk-around photos happen RIGHT THEN: four corners + the dash.",
            "Clear view of the license plate so it can be decoded.",
            "Custom plate (or anything like that) -> picture of the VIN number.",
          ],
        },
      ],
    },
    {
      id: "write-up",
      number: 2,
      label: "Write-Up",
      blocks: [
        { kind: "heading", text: "General Customer Write-Up" },
        {
          kind: "lines",
          lines: [
            "Get a ticket made.",
            "Customer info.",
            "Vehicle info.",
            "Customer concerns.",
          ],
        },
        { kind: "pointer", text: "How to Properly Write Up a Ticket (ShopCoach training — video entry 64 / quick reference entry 65)", href: "/apps" },
        { kind: "heading", text: "Service Call Write-Up" },
        {
          kind: "lines",
          lines: [
            "Greet.",
            "Make the ticket (Penske or new).",
            "Customer info.",
            "Vehicle info.",
            "Customer concerns.",
            "Quote it out approx.",
            "Approval over the phone.",
            "Deposit: half down on anything over $1,000 (except established accounts like Penske / MWS).",
          ],
        },
        { kind: "pointer", text: "How to Properly Write Up a Ticket (ShopCoach training — video entry 64 / quick reference entry 65)", href: "/apps" },
        {
          kind: "note",
          text: "Both run the same order every time: ticket -> customer info -> vehicle info -> customer concerns.",
        },
        {
          kind: "lines",
          lines: [
            "Advisor lane (Sarah rule): advisor reads the customer, writes them up, makes the clipboard + magnet, gets it to the dispatch bin.",
            "Advisor does NOT run it out to the technician.",
            "Drop-offs: clipboard to dispatch board, magnet in the tech's column with hours on it; tech works the board when done with the current job.",
            "Waiters are the exception a tech must come get / be told about.",
          ],
        },
      ],
    },
    {
      id: "quote",
      number: 3,
      label: "Quote",
      blocks: [
        { kind: "heading", text: "Main — general customers" },
        {
          kind: "lines",
          lines: [
            "Initial job on the ticket (oil change or testing) approved BEFORE the customer leaves the building.",
          ],
        },
        { kind: "heading", text: "Breakout — service calls" },
        {
          kind: "lines",
          lines: [
            "Add the canned job, all info in, approximate hours + mileage, get approval.",
            "Over $1,000 and NOT a normal customer or national account -> deposit (Step 4).",
          ],
        },
      ],
    },
    {
      id: "deposit",
      number: 4,
      label: "Deposit",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Deposit: half down on anything over $1,000 (except established accounts like Penske / MWS).",
            "The deposit always stays at HALF of the current ticket: $2,000 ticket = $1,000 down; grows to $3,000 = collect another $500; grows to $5,000 = collect up to $2,500 total down.",
            "Aimed at general consumers.",
            "Fleet: most fleet work is same-day and service trucks don't leave location until paid; Penske / MWS / normal everyday customers / national accounts are exempt from the deposit chase.",
          ],
        },
        { kind: "heading", text: "Financing rule" },
        {
          kind: "lines",
          lines: [
            "Customer getting financing -> fully estimate the ticket and CLOSE OUT the financing THAT DAY.",
            "Never wait until repairs are done: financing can expire — a customer approved for $5,000 at O'Bryan's can go buy furniture etc. and their levels change.",
            "All financing platforms require an admin finance fee + full payment the day they're approving repairs.",
            "ONE exception: total not known yet -> wait until the total is known AND the ticket is audited in Shift / the Ops platform with everything needed on it AND Parts has confirmed all parts are available -> then send for final approval on payment, BEFORE ordering anything.",
          ],
        },
      ],
    },
    {
      id: "in-person",
      number: 5,
      label: "In Person",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Concerns -> In Business Since 2007 brochure -> inspection standard -> seat them in the waiting room.",
            "Go over the In Business Since 2007 brochure + the inspection pamphlet.",
            "Then give the next step in Sean's words: \"Okay, we've got you all in the system here. We've gone over this. Now we're going to get your vehicle in. If we notice anything, we're going to give you a call, or ask you if you'd like to come out in the bay so we can show you what's going on.\"",
            "Then the vehicle goes in; anything noticed -> call them or bring them out to the bay (leads into Show & Sell).",
          ],
        },
      ],
    },
    {
      id: "show-and-sell",
      number: 6,
      label: "Show & Sell",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Tech's job: vehicle in the bay -> raise it up -> find that ONE thing -> bring it up to the advisor for the show and sell.",
            "Advisor hands the customer to the tech; tech guides them under the car with a flashlight, shows the leak or whatever it is.",
            "\"How much?\" -> tech's line: \"Oh, I don't handle any of that. I just work on getting it written up, and then the front takes care of that from there.\"",
            "Tech never discusses pricing.",
            "Advisor takes them back up front: waiting room, cup of coffee, small talk; after a minute or so: \"Hey, I'm going to go check and see how he's coming on getting that written up. And then I'll double check it, and I'll be in here to go over it with you.\"",
          ],
        },
      ],
    },
    {
      id: "parts",
      number: 7,
      label: "Parts",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Job approved + sold -> clipboard goes to Parts.",
            "Parts double-checks sourcing, availability, cost.",
            "Parts prints the parts sheet from the Google Drive spreadsheet, attaches it to the clipboard; clipboard into Waiting on Parts; magnet moves to Waiting on Parts.",
            "Parts arriving: check in off the sheet — yellow highlight each line, initial next to it.",
            "Scan the invoice or put it in the day pile for scanning.",
            "All parts in + marked off + received in Tekmetric -> clipboard goes ON TOP of the parts stack = the signal to the tech: all parts here, ready to go.",
            "Tech takes the magnet from Waiting on Parts down to their technician spot for Work in Progress.",
          ],
        },
      ],
    },
    {
      id: "dispatch",
      number: 8,
      label: "Dispatch",
      blocks: [
        { kind: "heading", text: "Level One" },
        {
          kind: "lines",
          lines: [
            "After In Person (pamphlets), IF it's a waiter the ticket is dispatched to a technician -> tech does Show & Sell -> brings it up to the advisor to sell / go over the estimate.",
            "APPROVED: goes to Parts.",
            "NOT APPROVED: goes to Quality Control.",
          ],
        },
        { kind: "heading", text: "Level Two" },
        {
          kind: "lines",
          lines: [
            "Once parts have all been received (end of Step 7, clipboard on top of the stack), the job sits on the table ready for dispatch to the technician who ORIGINALLY wrote it up — unless that tech is off (then another tech).",
          ],
        },
        {
          kind: "note",
          text: "Sean's full chain, his words: intake (includes write-up) -> quoting it -> deposit if required -> in person: pamphlets -> dispatch to tech if waiter -> show and sell -> advisor sells / goes over estimate -> approved to Parts, not approved to Quality Control -> parts received -> dispatch to the original tech.",
        },
      ],
    },
    {
      id: "quality-control",
      number: 9,
      label: "Quality Control",
      blocks: [
        {
          kind: "lines",
          lines: [
            "QC is the FINAL WORD that a vehicle is good to go. Big responsibility.",
            "1. Grab the checkoff sheet for the type of repair done; go down it.",
            "2. Double-check every entry on the ticket is correct. DOT numbers for tires on the ticket. Technician notes in for each job — real notes, not pencil-whipped.",
            "3. Questions -> the technician shows QC what they did + the old parts. QC takes pictures of the old parts, puts them on the inspection.",
            "4. All passes -> QC test drive, equal to or greater than the technician's final test drive.",
            "5. Passes -> bring it in, mini clean on the interior. Back the car in up near the front door so the customer can walk out, get right in, and go.",
            "6. Clipboard into the Completed Bin WITH the keys. Advisor sees it, goes over the ticket — accurate, pricing right, continuity kept (nobody changed something when they opened a job).",
            "7. Advisor puts it back in the Completed Bin and CALLS the customer, schedules a pickup time.",
            "QUALITY CONTROL also moves the magnet to their next stage.",
          ],
        },
      ],
    },
    {
      id: "pickup",
      number: 10,
      label: "Pickup",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Advisor greets at the front counter with the same greeting + \"Welcome back\" + the customer's NAME (\"Welcome back Joanne.\" \"Welcome back Rachel.\").",
            "\"I've got your vehicle all ready to go.\"",
            "Finish up the paperwork.",
            "Printed copies: go over exactly what we did, confirm everything.",
            "Get payment.",
            "Print a final copy.",
            "Customer signatures on OUR copy and THEIR copy.",
            "Go over it ONE more time so they know exactly what we did.",
            "Fold: bottom to the upper half, then fold once more — a trifold, horizontally.",
            "Hand them keys + paperwork.",
            "Wish them a great rest of their day.",
            "Customer out the door in their car -> advisor takes the clipboard with our final copy of the invoice, draws a line DIAGONALLY across the sheet, sets the clipboard with that paperwork on the rack next to the scanner -> scanned in with the end-of-day paperwork.",
          ],
        },
      ],
    },
  ],
};

const PARTS: FlowPosition = {
  id: "parts",
  label: "Parts",
  standingNotes: [
    "EVERY morning after the morning meeting, Parts AND Technicians go through and organize the board the way it's supposed to be, based on the tickets on hand.",
    "PARTS maintains the board during the day because techs sometimes forget.",
  ],
  steps: [
    {
      id: "receive-and-check",
      number: 1,
      label: "Receive & Check",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Job approved + sold -> clipboard goes to Parts.",
            "Parts double-checks sourcing, availability, cost.",
          ],
        },
      ],
    },
    {
      id: "parts-sheet",
      number: 2,
      label: "Parts Sheet",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Parts prints the parts sheet from the Google Drive spreadsheet, attaches it to the clipboard.",
          ],
        },
      ],
    },
    {
      id: "waiting-on-parts",
      number: 3,
      label: "Waiting on Parts",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Clipboard into Waiting on Parts; magnet moves to Waiting on Parts.",
          ],
        },
      ],
    },
    {
      id: "check-in",
      number: 4,
      label: "Check-In",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Parts arriving: check in off the sheet — yellow highlight each line, initial next to it.",
            "Scan the invoice or put it in the day pile for scanning.",
          ],
        },
      ],
    },
    {
      id: "all-parts-in",
      number: 5,
      label: "All Parts In",
      blocks: [
        {
          kind: "lines",
          lines: [
            "All parts in + marked off + received in Tekmetric -> clipboard goes ON TOP of the parts stack = the signal to the tech: all parts here, ready to go.",
            "Tech takes the magnet from Waiting on Parts down to their technician spot for Work in Progress.",
          ],
        },
      ],
    },
    {
      id: "checking-in-a-customer",
      number: 6,
      label: "Checking In a Customer",
      blocks: [
        {
          kind: "pointer",
          text: "Checking IN a customer wraps back to the BEGINNING of the Sales process — Sales Step 1 Intake.",
          href: "/flow/sales#step-1-intake",
        },
      ],
    },
    {
      id: "end-of-day-paperwork-scanning",
      number: 7,
      label: "End of Day Paperwork Scanning",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Customer packets scanned in.",
            "Invoices scanned SEPARATELY.",
            "Cash count put into Tekmetric through that process.",
          ],
        },
        { kind: "pointer", text: "Tekmetric — Managing the Cash Drawer", href: "https://support.tekmetric.com/hc/en-us/articles/28218034330007-Managing-the-Cash-Drawer" },
      ],
    },
    {
      id: "cash-drawer-count",
      number: 8,
      label: "Cash Drawer Count",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Print Tekmetric end-of-day report, then drawer countdown begins",
            "Starting and ending drawer = $250.00 (5×$20, 5×$10, 11×$5, 27×$1, 40×.25, 50×.10, 40×.05, 100×.01)",
            "No payouts from the cash drawer — petty cash or credit card only, receipts documented",
            "Drawer light (<$250): figure out why and fix it; if it can't be made right, make a change order",
            "Verify cash deposit vs Cash Payments on the EOD report — must match the count sheet",
            "Petty bag under $500 → cash into petty bag with deposit slip, logged on Petty Cash Log; petty at $500 → deposit slip to CNB",
            "Checks verified vs EOD, deposit slip to CNB, photocopy with Daily Report",
            "Both deposits → bag/envelope → CNB night deposit, every day",
            "Count sheet also records Credit Card, Other Payment, charged-to-AR, cleared-from-AR (all from EOD)",
          ],
        },
      ],
    },
    {
      id: "lead-sheet",
      number: 9,
      label: "Lead Sheet",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Sarah files the Parts lead sheet in ShopCoach, daily, before she leaves, every field from the day's real numbers",
            "It feeds OwnerHQ nightly",
            "Parts Sold $ MTD",
            "Parts Cost $ MTD",
            "Parts Cost % MTD",
            "Parts Gross Profit $",
            "Profit $",
            "Returns/Credits Processed Today",
            "Returns/Credits Received Today",
            "Shop Supplies Purchased Today $",
            "Cores $ Outstanding",
          ],
        },
      ],
    },
  ],
};

const TECHNICIANS: FlowPosition = {
  id: "technicians",
  label: "Technicians",
  standingNotes: [
    "Technician NOTES rule: at ALL stages the technician keeps notes updated on what they found — Concern, Cause, Correction (the 3 C's).",
    "EVERY morning after the morning meeting, Parts AND Technicians go through and organize the board the way it's supposed to be, based on the tickets on hand.",
  ],
  steps: [
    {
      id: "waiter-receive-and-inspect",
      number: 1,
      label: "Waiter — Receive & Inspect",
      slices: [
        {
          id: "test-drive-inspection",
          label: "Test Drive — with the inspection (verify the concern)",
          blocks: [
            {
              kind: "lines",
              lines: [
                "Test drive with Step 1, as part of the five-part inspection (verify the concern).",
                "Tow-ins: sometimes no initial test drive is possible — a TOW-IN INSPECTION is charged on ALL tow-ins for the extra time: initial inspection, pushing the vehicle in or out, etc.",
              ],
            },
          ],
        },
      ],
      blocks: [
        {
          kind: "lines",
          lines: [
            "Receive waiter RO -> walk-around + walk-around pictures at the car -> five-part inspection.",
            "Notes updated on what you found — Concern, Cause, Correction (the 3 C's).",
          ],
        },
        {
          kind: "heading",
          text: "The Five-Part Inspection",
        },
        {
          kind: "lines",
          lines: [
            "This is the inspection you do on every car, every time. It is a no-wrench inspection, it should take about 15 minutes, and it is what drives your tech quote to where it should be.",
            "1. Walk around",
            "2. Interior",
            "3. Test drive",
            "4. Under hood",
            "5. Under car",
            "do not stop to write things down while you are inspecting. Memorize what you see during each part, then make all your notes after you finish that part.",
          ],
        },
      ],
    },
    {
      id: "waiter-show-and-sell",
      number: 2,
      label: "Waiter — Show & Sell",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Raise it up, initial Show & Sell look — the ONE item should already be found in the five-part inspection.",
            "Tech takes it to the advisor, advisor brings the customer out, TECH does the showing.",
            "\"How much\" -> hand back to advisor.",
            "Tech never discusses pricing.",
            "Notes updated on what you found — Concern, Cause, Correction (the 3 C's).",
          ],
        },
      ],
    },
    {
      id: "waiter-finish-to-qc",
      number: 3,
      label: "Waiter — Finish Service to QC",
      slices: [
        {
          id: "test-drive-waiter-finished",
          label: "Test Drive — waiter service finished",
          blocks: [
            {
              kind: "lines",
              lines: [
                "Test drive after Step 3, waiter service finished.",
              ],
            },
          ],
        },
      ],
      blocks: [
        {
          kind: "lines",
          lines: [
            "Tech finishes the service -> vehicle to Quality Control, QC takes it from there.",
            "Notes updated on what you found — Concern, Cause, Correction (the 3 C's).",
          ],
        },
      ],
    },
    {
      id: "drop-off-inspection",
      number: 4,
      label: "Drop-Off — Inspection",
      blocks: [
        {
          kind: "lines",
          lines: [
            "RO from the dispatch bin -> five-part inspection, CUSTOMER CONCERN FIRST, anything else secondary.",
            "Tow-ins: sometimes no initial test drive is possible — a TOW-IN INSPECTION is charged on ALL tow-ins for the extra time: initial inspection, pushing the vehicle in or out, etc.",
            "Notes updated on what you found — Concern, Cause, Correction (the 3 C's).",
          ],
        },
        {
          kind: "heading",
          text: "The Five-Part Inspection",
        },
        {
          kind: "lines",
          lines: [
            "This is the inspection you do on every car, every time. It is a no-wrench inspection, it should take about 15 minutes, and it is what drives your tech quote to where it should be.",
            "1. Walk around",
            "2. Interior",
            "3. Test drive",
            "4. Under hood",
            "5. Under car",
            "do not stop to write things down while you are inspecting. Memorize what you see during each part, then make all your notes after you finish that part.",
          ],
        },
      ],
    },
    {
      id: "findings-and-estimate",
      number: 5,
      label: "Findings & Estimate",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Findings on the concern -> estimate parts + labor (+ any services needed with it) -> estimate clipboard to the advisor.",
            "Notes updated on what you found — Concern, Cause, Correction (the 3 C's).",
          ],
        },
      ],
    },
    {
      id: "approval-next-vehicle",
      number: 6,
      label: "Approval — Next Vehicle",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Tech waits on approval or moves to the next vehicle.",
            "EITHER WAY (quick approval or not) parts are the wait, so the tech finishes their initial service, gets the vehicle OUT, and gets the next vehicle in.",
            "Quick approval -> to Parts, car pushed out of the building until parts come in, tech grabs the next clipboard.",
            "Notes updated on what you found — Concern, Cause, Correction (the 3 C's).",
          ],
        },
      ],
    },
    {
      id: "board",
      number: 7,
      label: "The Board",
      slices: [
        {
          id: "test-drive-repairs-finished",
          label: "Test Drive — repairs finished, then to QC",
          blocks: [
            {
              kind: "lines",
              lines: [
                "When finished, the technician test-drives to confirm the repairs took care of the customer concern AND any additional repairs done — then the vehicle goes to QC.",
                "This is the tech's final test drive that QC's Step 9 drive is measured equal-or-greater against.",
              ],
            },
          ],
        },
      ],
      blocks: [
        {
          kind: "lines",
          lines: [
            "EVERY morning after the morning meeting, Parts AND Technicians go through and organize the board the way it's supposed to be, based on the tickets on hand. This sets the board's defined order (the order the 11 AM pull rule follows).",
            "From 11 AM techs can pull tickets with parts on the parts table, in the defined board order (Parts -> Work in Progress).",
            "Order can be readjusted for a customer's needs (faster in/out), but a job still waiting on parts does not get jumped ahead.",
            "Previous work gets completed FIRST, before new work.",
            "New work can be put off a day or so, roughly, depending on the customer and the time frame promised.",
            "We try not to promise time frames, but sometimes it happens — especially to get a sale — and a promised frame counts in the board order.",
            "Moving your magnet to the next stage is the TECHNICIAN's own responsibility.",
            "Notes updated on what you found — Concern, Cause, Correction (the 3 C's).",
          ],
        },
      ],
    },
  ],
};

const LEADERSHIP: FlowPosition = {
  id: "leadership",
  label: "Leadership",
  seanOnly: true,
  seanOnlyNotice:
    "Leadership is blocked to Sean's login only for now. Team seats: Manager Lead, Sales Lead, Parts Lead, Shop Lead — each position is invited to the leadership team. RIGHT NOW the only person on it is Sean.",
  standingNotes: [
    "Weekly WEDNESDAY: the EOS L10 meeting, typically OFF SITE, whole leadership team. 90 min.",
    "Quarterly + annual meetings: \"haven't been very good about\" them — something to work on.",
    "Off-track items drop to the Issues List, no discussion in the reporting segments.",
  ],
  steps: [
    { id: "segue", number: 1, label: "Segue — 5 min", blocks: [{ kind: "lines", lines: ["Segue — 5 min."] }] },
    { id: "scorecard", number: 2, label: "Scorecard — 5 min", blocks: [{ kind: "lines", lines: ["Scorecard — 5 min."] }] },
    { id: "rock-review", number: 3, label: "Rock Review — 5 min", blocks: [{ kind: "lines", lines: ["Rock Review — 5 min."] }] },
    { id: "headlines", number: 4, label: "Customer/Employee Headlines — 5 min", blocks: [{ kind: "lines", lines: ["Customer/Employee Headlines — 5 min."] }] },
    { id: "to-do-list", number: 5, label: "To-Do List — 5 min", blocks: [{ kind: "lines", lines: ["To-Do List — 5 min."] }] },
    { id: "ids", number: 6, label: "IDS — 60 min", blocks: [{ kind: "lines", lines: ["IDS — 60 min.", "Off-track items drop to the Issues List, no discussion in the reporting segments."] }] },
    { id: "conclude", number: 7, label: "Conclude — 5 min", blocks: [{ kind: "lines", lines: ["Conclude — 5 min (recap to-dos, cascading messages, rate 1-10)."] }] },
  ],
};

const MANAGERS: FlowPosition = {
  id: "managers",
  label: "Managers",
  seanOnly: true,
  seanOnlyNotice:
    "For now the Managers page is kept to SEAN only (same owner-only treatment as Leadership).",
  standingNotes: [
    "Standing responsibilities: hiring, firing, write-ups, sometimes marketing direction. \"A whole lot can go into it — that's the basic overview.\"",
    "Manager is the BACKUP when the service advisor can't be in.",
    "Manager holds his team ACCOUNTABLE to the process.",
  ],
  steps: [
    {
      id: "opens-the-store",
      number: 1,
      label: "Opens the Store — 7 AM",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Opens the store first, 7 AM every day.",
            "Opening = everything turned on + reviewing everything while prepping the morning meeting (finger on the pulse).",
          ],
        },
      ],
    },
    {
      id: "appointments-morning-meeting",
      number: 2,
      label: "Appointments + Morning Meeting",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Appointments checked in + morning meeting planned.",
            "Manager LEADS the morning meeting (generated through a George Fix app): day's incoming appointments, previous day's work, upcoming work/new appointments.",
          ],
        },
      ],
    },
    {
      id: "audits-paperwork",
      number: 3,
      label: "Audits the Day's Paperwork",
      blocks: [{ kind: "lines", lines: ["Audits the day's work paperwork."] }],
    },
    {
      id: "helps-workflow",
      number: 4,
      label: "Helps Shop Workflow",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Helps shop workflow (keeps everybody on the same plan and pathway).",
          ],
        },
      ],
    },
    {
      id: "steps-into-sales",
      number: 5,
      label: "Steps Into Sales",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Steps into sales when needed AND gets credit for those sales.",
            "Manager is the BACKUP when the service advisor can't be in.",
          ],
        },
      ],
    },
    {
      id: "end-of-day-audit",
      number: 6,
      label: "End of Day — Audit",
      blocks: [
        {
          kind: "lines",
          lines: [
            "End of day: audit paperwork, verify everybody got their work done.",
          ],
        },
      ],
    },
    {
      id: "manager-lead-to-owner",
      number: 7,
      label: "Manager Lead to the Owner",
      blocks: [
        {
          kind: "lines",
          lines: [
            "Fills out the manager lead that goes to the owner (already happens).",
          ],
        },
      ],
    },
  ],
  sections: [
    {
      id: "writer-manager",
      label: "Writer Manager",
      blocks: [
        {
          kind: "slot",
          label: "Writer Manager — named only, NOT dictated. Section built from Drive doc \"Writer/Manager – Roles & Responsibilities\" (Sep 2025); content to be filled from that document word for word.",
        },
        {
          kind: "note",
          text: "Responsibilities may include this, plus anything else we deem necessary.",
        },
      ],
    },
    {
      id: "store-manager",
      label: "Store Manager",
      blocks: [
        {
          kind: "slot",
          label: "Store Manager — section built from Drive doc \"O'Bryan Solutions Store Manager\" (Mar 2025); content to be filled from that document word for word. Note: that doc says facility unlocked/operational by 6:30 AM; Sean's Manager dictation says opens 7 AM. Different levels — both kept as written in their sources.",
        },
        {
          kind: "note",
          text: "Responsibilities may include this, plus anything else we deem necessary.",
        },
      ],
    },
  ],
};

export const FLOW_POSITIONS: FlowPosition[] = [
  SALES,
  PARTS,
  TECHNICIANS,
  LEADERSHIP,
  MANAGERS,
];

export function flowPositionById(id: string): FlowPosition | undefined {
  return FLOW_POSITIONS.find((p) => p.id === id);
}

/** Deep-link hash for one exact step, e.g. #step-4-deposit */
export function stepHash(step: FlowStep): string {
  return `step-${step.number}-${step.id}`;
}
