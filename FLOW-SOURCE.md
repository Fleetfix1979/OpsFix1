# OpsFix Flow Navigation — Sean's design (dictated Dec 15, 2026, voice call, OpsFix chat)

## The problem it solves
- Content Sean puts into OpsFix keeps getting rewritten/reworded. It must not be.
- The knowledge base must NOT be a pile of 900 (or 40) separate documents to dig through.

## The design (Sean's words, structured)
- Home / pie: tap a top-level area (e.g. **Sales**).
- The area opens ONE page showing a **running arrow**: a solid bold line/arrow split into colored segments, one segment per step of the process (first segment: **Intake**, then the next steps in order).
- Tap a segment -> the panel below it opens showing THAT step's process. Tap the next segment -> the new step's process opens and the previous one collapses. One step open at a time.
- **The same setup repeats under every top-level area you click** — every category works this way, not a document list.
- Content inside each step = Sean's approved process, verbatim (his posters/PDFs and dictations). No AI rewording, no paraphrase, no "improvements."
- Search still lands on the same step/page directly (standing rule from Dec 15).

## ShopCoach side (reinforcement, separate from OpsFix pages)
- ShopCoach trains/reinforces the SAME process with quizzes for advisors and staff.
- Repetition is intentional. Sean's line for staff who complain it's the same information over and over: **"You still haven't mastered it in doing it in real life."**
- OpsFix = the process itself (front of house). ShopCoach = training that teaches staff to follow the OpsFix process exactly. Never mix these pages/rules with Anna's apps or rulebook.

## Process points Sean dictated in the same call (to live inside the steps)
- Phone greeting: "Thank you for calling O'Bryan Auto and Diesel, how may I help you?" -> customer states need -> "Yes, I can help you with that."
- Service call intake follows the same path: greet -> make the ticket (Penske or new) -> customer info -> vehicle info -> customer concerns -> quote it out approx -> approval over the phone -> **deposit: half down on anything over $1,000** (except established accounts like Penske / MWS).
- In person: concerns -> In Business Since 2007 brochure -> inspection standard -> seat them in the waiting room.
- Phone branches: service call / appointment / price shopper. Price shopper -> Anytime Script or What Makes You Think That script.
- Advisor lane (Sarah rule): advisor reads the customer, writes them up, makes the clipboard + magnet, gets it to the dispatch bin. Advisor does NOT run it out to the technician. Drop-offs: clipboard to dispatch board, magnet in the tech's column with hours on it; tech works the board when done with the current job. Waiters are the exception a tech must come get / be told about.
- Ticket audit after the tech is done happens in the system (Shift / the OpsFix extension when built) — camera wire frames and spaghetti diagrams are improvement tools to keep a pulse on the process, not to be overbearing.

## How we make it happen (Sean, Dec 15: "we don't want to just dump it in there and hope it's right")
1. **Lock the source first.** The two posters Sean supplied tonight (Sales Process v32, Phone Protocols & Scripts v31) plus "The Basics are the Way" outline are the locked source text. Nothing enters a flow page unless it comes from those or Sean's direct dictation — word for word.
2. **Build ONE pilot flow: Sales.** Arrow segments follow the Sales poster in order: Intake/Greeting -> Brochures & Inspection Standard -> Show & Sell -> Quote & Approval -> Deposit (half down over $1,000) -> Parts & Dispatch (clipboard + magnet + dispatch bin) -> Quality Check -> Pickup.
3. **Sean clicks the pilot himself before anything else is built.** If the pilot isn't right, nothing scales.
4. **Copy the same shell** to Service Calls, Tow-Ins, Check-In, Phones — each filled only from its own poster/dictation, verbatim.
5. **Verify by clicking through like staff** (verify-before-fixed rule); search/Ask must land on the same step page.
6. **ShopCoach quizzes come last**, built off the exact same steps and wording — reinforcement only, no new wording.
7. The old document list retires behind the flow pages as each flow goes live; the kept entries become the source the steps draw from.

## Ask OpsFix routing rule (Sean, Dec 15, 2026, 8:30 PM)
- When staff tap the floater icon / Ask OpsFix and ask a process question — e.g. "how do I take a deposit" or "are deposits required" — Ask must take them STRAIGHT to the operation card (the exact step on the flow page, opened), NOT to a document, not to a list of documents.
- This is the same two-ways-in rule: pie tap or search/Ask, same operation card at the end.
- Known defect this fixes: Deposits entry #470 is findable by Knowledge search but Ask the Playbook errors/misses it.
- Added to the Sales Flow Space pilot (Dec 15, 8:30 PM): an Ask box on the page; deposit questions jump to and open the Deposit step.

## Main page + approval (Sean, Dec 15, 2026, 8:42 PM)
- Sean APPROVED the Sales Flow Space pilot ("Yes, I like that").
- Main page = the circle with individual pie cuts for each level: **Sales, Parts, Technicians, Leadership, Managers**. Tap a slice -> that position's running-arrow process page.
- Edit issued to the Space: pie home added; Sales slice opens the built flow; the other four positions get the same arrow page, steps filled ONLY from Sean's dictation (no invented steps).

## The standard "If You Don't" block (Sean, Dec 15, 2026, 8:51 PM — applies to EVERY step, every position)
"You're failing the customer. You're not following every car, every time, and you are in violation of company standards. Pay more attention to your ShopCoach training and get it drilled in. Repeated misuse will remove you from the bonus structure in ShopCoach until you get it right."
- Applies on the phone, in person, in everything at the shop.
- Page line: "This is not something new. This is the basics. You master the basics, and then you keep remastering the basics."
- Edit issued to the Sales Flow Space to replace all per-step "If You Don't" text with this one standard block.

## Sean's review of the pilot (Dec 15, 2026, 8:53 PM)
- Step 1 Intake: "How You Do It" approved as-is (answer phone, let them spill, "Yes, I can help you with that"). Its "If You Don't" must show the standard block.
- Step 2 Write-Up: must NOT read as service-calls-only. Split into TWO parts: **General Customer Write-Up** and **Service Call Write-Up**. Both run the same order every time: ticket -> customer info -> vehicle info -> customer concerns.
- "Get a ticket made" should LINK to the training (Tekmetric training or our own training on how to write up a ticket). OPEN ITEM: exact training URL not yet in hand — George to pull the real link; do NOT invent one. Space has a "training link to be added" tap element meanwhile.
- Edit issued to the Space Dec 15, 8:53 PM.

## Sean's review, round 2 (Dec 15, 2026, 8:54 PM)
- Write-Up split CONFIRMED BUILT in the Space: General Customer Write-Up / Service Call Write-Up, ticket->customer->vehicle->concerns in both, training link slot on "Get a ticket made," standard If You Don't on Intake + Write-Up + all steps.
- Step 3 Quote: same two-part treatment. MAIN (general customers): initial job on the ticket (oil change or testing) approved BEFORE the customer leaves the building. BREAKOUT BOX on the right (service calls): add the canned job, all info in, approximate hours + mileage, get approval. Over $1,000 and NOT a normal customer or national account -> deposit (Step 4). Edit issued Dec 15, 8:54 PM.

## Deposit top-up rule (Sean, Dec 15, 2026, 8:55 PM — Step 4)
- The deposit always stays at HALF of the current ticket: $2,000 ticket = $1,000 down; grows to $3,000 = collect another $500; grows to $5,000 = collect up to $2,500 total down.
- Aimed at general consumers. Fleet: most fleet work is same-day and service trucks don't leave location until paid; Penske / MWS / normal everyday customers / national accounts are exempt from the deposit chase.
- Edit issued to the Space Dec 15, 8:55 PM. (Matches Deposits entry #470: "deposit grows with the ticket.")

## Step 5 In Person (Sean, Dec 15, 2026, 8:56 PM)
- Steps 5 and 1 are really the same gathering; Step 5's own content starts after info + approval: go over the In Business Since 2007 brochure + the inspection pamphlet, then give the next step in Sean's words: "Okay, we've got you all in the system here. We've gone over this. Now we're going to get your vehicle in. If we notice anything, we're going to give you a call, or ask you if you'd like to come out in the bay so we can show you what's going on."
- Then the vehicle goes in; anything noticed -> call them or bring them out to the bay (leads into Show & Sell). Edit issued Dec 15, 8:56 PM.

## Intake walk-around photos (Sean, Dec 15, 2026, 8:58 PM — Step 1)
- When staff go out to get the vehicle information, walk-around photos happen RIGHT THEN: four corners + the dash.
- Clear view of the license plate so it can be decoded. Custom plate (or anything like that) -> picture of the VIN number.
- Edit issued to the Space Dec 15, 8:58 PM.

## Step 6 Show & Sell (Sean, Dec 15, 2026, 9:00 PM)
- Tech's job: vehicle in the bay -> raise it up -> find that ONE thing -> bring it up to the advisor for the show and sell.
- Advisor hands the customer to the tech; tech guides them under the car with a flashlight, shows the leak or whatever it is.
- "How much?" -> tech's line: "Oh, I don't handle any of that. I just work on getting it written up, and then the front takes care of that from there." Tech never discusses pricing.
- Advisor takes them back up front: waiting room, cup of coffee, small talk; after a minute or so: "Hey, I'm going to go check and see how he's coming on getting that written up. And then I'll double check it, and I'll be in here to go over it with you."
- If You Don't on this step = the standard block (Sean re-confirmed). Edit issued Dec 15, 9:00 PM.

## Step 7 Parts (Sean, Dec 15, 2026, 9:01 PM)
- Job approved + sold -> clipboard goes to Parts. Parts double-checks sourcing, availability, cost.
- Parts prints the parts sheet from the Google Drive spreadsheet, attaches it to the clipboard; clipboard into Waiting on Parts; magnet moves to Waiting on Parts.
- Parts arriving: check in off the sheet — yellow highlight each line, initial next to it. Scan the invoice or put it in the day pile for scanning.
- All parts in + marked off + received in Tekmetric -> clipboard goes ON TOP of the parts stack = the signal to the tech: all parts here, ready to go.
- Tech takes the magnet from Waiting on Parts down to their technician spot for Work in Progress.
- Edit issued Dec 15, 9:01 PM.
- Dec 15, 9:03 PM: Sean CONFIRMED Step 7 Parts is correct exactly as currently built. The quality-check / Completed Bin / call-customer piece is NOT part of Step 7; it lands wherever Sean dictates it (expected with Step 8 Dispatch).
- Dec 15, 9:06 PM: Step order SETTLED by Sean — Step 5 In Person STAYS at position 5 (not moved up). His reasoning: this is the in-person write-up, the customer standing at the counter; it seems a little weird there, but it's where it should be. Arrow order final: 1 Intake, 2 Write-Up, 3 Quote, 4 Deposit, 5 In Person, 6 Show & Sell, 7 Parts, 8 Dispatch.

## Step 8 Dispatch — two levels (Sean, Dec 15, 2026, 9:12-9:15 PM)
- LEVEL ONE: after In Person (pamphlets), IF it's a waiter the ticket is dispatched to a technician -> tech does Show & Sell -> brings it up to the advisor to sell / go over the estimate -> APPROVED: goes to Parts. NOT APPROVED: goes to Quality Control.
- LEVEL TWO: once parts have all been received (end of Step 7, clipboard on top of the stack), the job sits on the table ready for dispatch to the technician who ORIGINALLY wrote it up — unless that tech is off (then another tech).
- Sean's full chain, his words: intake (includes write-up) -> quoting it -> deposit if required -> in person: pamphlets -> dispatch to tech if waiter -> show and sell -> advisor sells / goes over estimate -> approved to Parts, not approved to Quality Control -> parts received -> dispatch to the original tech.
- Quality Control is named only as the destination for not-approved tickets so far — what QC does is NOT yet dictated. Do not invent it.
- Edit issued to the Space Dec 15, 9:15 PM.

## Quality Control (Sean, Dec 15, 2026, 9:17 PM) — its own page in the Space
QC is the FINAL WORD that a vehicle is good to go. Big responsibility. Sequence:
1. Grab the checkoff sheet for the type of repair done; go down it.
2. Double-check every entry on the ticket is correct. DOT numbers for tires on the ticket. Technician notes in for each job — real notes, not pencil-whipped.
3. Questions -> the technician shows QC what they did + the old parts. QC takes pictures of the old parts, puts them on the inspection.
4. All passes -> QC test drive, equal to or greater than the technician's final test drive.
5. Passes -> bring it in, mini clean on the interior. Back the car in up near the front door so the customer can walk out, get right in, and go.
6. Clipboard into the Completed Bin WITH the keys. Advisor sees it, goes over the ticket — accurate, pricing right, continuity kept (nobody changed something when they opened a job).
7. Advisor puts it back in the Completed Bin and CALLS the customer, schedules a pickup time.
- This dictation is where the quality-check / Completed Bin / call-customer piece lives (resolves the Dec 15 9:02 PM open flag).
- Placement: QC got its OWN page in the Space, linked from Step 8 Dispatch where QC is named. Sean can move it (e.g. Step 9) if he wants.
- Edit issued Dec 15, 9:17 PM.

## Pickup (Sean, Dec 15, 2026, 9:19 PM) — its own page, linked from QC
- Advisor greets at the front counter with the same greeting + "Welcome back" + the customer's NAME ("Welcome back Joanne." "Welcome back Rachel."). "I've got your vehicle all ready to go." Finish up the paperwork.
- Printed copies: go over exactly what we did, confirm everything. Get payment. Print a final copy. Customer signatures on OUR copy and THEIR copy. Go over it ONE more time so they know exactly what we did.
- Fold: bottom to the upper half, then fold once more — a trifold, horizontally. Hand them keys + paperwork. Wish them a great rest of their day.
- Edit issued Dec 15, 9:19 PM (own page, linked from the end of the QC page).
- Pickup CLOSING step (Sean, Dec 15, 2026, 9:19 PM): customer out the door in their car -> advisor takes the clipboard with our final copy of the invoice, draws a line DIAGONALLY across the sheet, sets the clipboard with that paperwork on the rack next to the scanner -> scanned in with the end-of-day paperwork. Sent to the Pickup builder while it was still building the page.
- Dec 15, 9:54 PM: Sean ruled QC + Pickup do NOT stay as button-linked pages inside other steps — they join the ARROW as Step 9 Quality Control and Step 10 Pickup, content moved word for word, separate pages/buttons removed. Edit issued.

## Financing rule — Step 4 Deposit (Sean, Dec 15, 2026, 9:58 PM)
- Customer getting financing -> fully estimate the ticket and CLOSE OUT the financing THAT DAY. Never wait until repairs are done: financing can expire — a customer approved for $5,000 at O'Bryan's can go buy furniture etc. and their levels change.
- All financing platforms require an admin finance fee + full payment the day they're approving repairs.
- ONE exception: total not known yet -> wait until the total is known AND the ticket is audited in Shift / the Ops platform with everything needed on it AND Parts has confirmed all parts are available -> then send for final approval on payment, BEFORE ordering anything.
- Edit issued to the Space Dec 15, 9:58 PM. (Matches the Dec 15 financing ruling in MEMORY.md.)

## Parts position page — next (Sean, Dec 15, 2026, 9:58 PM)
- On the main pie diagram, the Parts person's page duplicates SOME of the Sales flow — the PARTS process — not the whole sales process. Parts page is the next build after Sales.
- Dec 15, 10:04 PM: Sean ordered the Parts arrow built by folding the parts steps out of Sales Step 7: (1) Receive & Check (sourcing/availability/cost), (2) Parts Sheet (Google Drive spreadsheet printout on the clipboard), (3) Waiting on Parts (clipboard + magnet), (4) Check-In (yellow highlight + initials; invoice scan/day pile), (5) All Parts In (received in Tekmetric; clipboard on top of the stack = tech's signal; magnet to WIP). Sales Step 7 stays — duplication intended. Sean modifies from there. Edit issued.
- Dec 15, ~10:06 PM: Parts arrow edit VERIFIED live in the Space (5 steps as above, standard If You Don't, home list shows Parts ready); reported to Sean. Sales = 10 steps complete in Sean's words. Remaining shells: Technicians, Leadership, Managers (await Sean's dictation). Open: real Tekmetric ticket write-up training link (placeholder in Step 2), Show & Sell standalone placement under Technicians/Managers/Sales per Sean's earlier order.
- Dec 15, 10:20 PM: Sean added five required duties to the PARTS flow, named only (steps inside NOT yet dictated): (6) Checking on a Customer, (7) Presenting to a Customer, (8) End of Day Paperwork Scanning, (9) Cash Drawer Count, (10) Lead Sheet. Added as named segments with "to be dictated" panels — no invented content. NOTE: cash drawer figures exist in the Dec 10 employee-site capture ($250 start/end, no payouts, petty bag to $500 then CNB deposit, nightly drop) — flagged to Sean, NOT imported without his word. Edit issued.
- Dec 15, 10:38 PM: Parts corrections from Sean — Step 6 is CHECKING IN a customer (not "checking on"): it wraps back to the BEGINNING of the Sales process (pointer to Sales Step 1, no own content). Step 7 PRESENTING is REMOVED from Parts entirely: parts people are not salespeople; presenting is always the ADVISOR's job. Parts renumbers to 9 steps (Scanning 7, Cash Drawer 8, Lead Sheet 9). Edit issued.
- Dec 15, 10:39 PM: Parts Step 7 End of Day Paperwork Scanning dictated: customer packets scanned in; invoices scanned SEPARATELY; cash count put into Tekmetric through that process, with a link slot to the Tekmetric cash-count process (URL not in hand — honest slot, never invented). Edit issued. (Sean's trailing "basket/bottle" line was room noise, not process content — left out.)

## Technicians flow (Sean, Dec 15, 2026, 10:43 PM) — 7 segments, two branches
WAITER: (1) receive waiter RO -> walk-around + walk-around pictures at the car -> five-step inspection. (2) raise it up, initial Show & Sell look — the ONE item should already be found in the five-step inspection; tech takes it to the advisor, advisor brings the customer out, TECH does the showing; "how much" -> hand back to advisor. (3) tech finishes the service -> vehicle to Quality Control, QC takes it from there.
DROP-OFF: (4) RO from the dispatch bin -> five-step inspection, CUSTOMER CONCERN FIRST, anything else secondary. (5) findings on the concern -> estimate parts + labor (+ any services needed with it) -> estimate clipboard to the advisor. (6) tech waits on approval or moves to the next vehicle; quick approval -> to Parts, car pushed out of the building until parts come in, tech grabs the next clipboard.
BOARD: (7) from 11 AM techs can pull tickets with parts on the parts table, in the defined board order (Parts -> Work in Progress); order can be readjusted for a customer's needs (faster in/out), but a job still waiting on parts does not get jumped ahead.
- The FIVE STEPS of the inspection are NOT in this dictation and NOT yet found in records (quick search Dec 15 night: only the Connecteam "No Wrench Inspection" Loom + inspection sections surfaced — no written five steps). Panels reference it honestly until sourced or dictated.
- Edit issued to the Space Dec 15, 10:43 PM.
- Technician NOTES rule (Sean, Dec 15, 2026, 10:45 PM): at ALL stages the technician keeps notes updated on what they found — Concern, Cause, Correction (the 3 C's). Standing line at the top of the Technicians page + repeated in the finding panels. Sent to the running Technicians builder.
- Correction (Sean, Dec 15, 2026, 10:45 PM): the drop-off approval step is NOT conditional — EITHER WAY (quick approval or not) parts are the wait, so the tech finishes their initial service, gets the vehicle OUT, and gets the next vehicle in. Sent to the running Technicians builder.
- Technician TEST DRIVE (Sean, Dec 15, 2026, 10:46 PM): when finished, the technician test-drives to confirm the repairs took care of the customer concern AND any additional repairs done — then the vehicle goes to QC. (This is the tech's final test drive that QC's Step 9 drive is measured equal-or-greater against.) Added as Technicians Step 8. Edit issued.
- MORNING BOARD setup (Sean, Dec 15, 2026, 10:48 PM): EVERY morning after the morning meeting, Parts AND Technicians go through and organize the board the way it's supposed to be, based on the tickets on hand. This sets the board's defined order (the order the 11 AM pull rule follows). Placed: head of Technicians Step 7 + standing line at the top of the Parts page. Edit issued.
- MAGNET responsibility (Sean, Dec 15, 2026, 10:48 PM): moving your magnet to the next stage is the TECHNICIAN's own responsibility (on the Technicians page, Step 7). PARTS maintains the board during the day because techs sometimes forget. QUALITY CONTROL also moves the magnet to their next stage (added to Sales Step 9 QC). Edit issued.
- Board PRIORITY rule (Sean, Dec 15, 2026, 10:50 PM, Technicians Step 7): previous work gets completed FIRST, before new work. New work can be put off a day or so, roughly, depending on the customer and the time frame promised. We try not to promise time frames, but sometimes it happens — especially to get a sale — and a promised frame counts in the board order. Edit issued.
- TEST DRIVE placement SETTLED (Sean, Dec 15, 2026, 10:53 PM, picked from George's options): NO single Step 8 — a SMALL test-drive slice at EACH point it happens: (a) with Step 1, as part of the five-step inspection (verify the concern); (b) after Step 3, waiter service finished; (c) when repairs are finished — the confirming drive (old Step 8 content), then to QC. Edit issued.
- TOW-IN inspection charge (Sean, Dec 15, 2026, 10:53 PM): on tow-ins, sometimes no initial test drive is possible — a TOW-IN INSPECTION is charged on ALL tow-ins for the extra time: initial inspection, pushing the vehicle in or out, etc. NO price given — none invented. Attached to the Technicians Step 1 test-drive slice. Sent to the running builder.
- Placement (Sean, Dec 15, 2026, 10:54 PM): the tow-in inspection rule sits mostly on Step 1 AND Step 4 — both five-step inspection steps.

## Leadership (Sean, Dec 15, 2026, 10:55 PM)
- Team seats: Manager Lead, Sales Lead, Parts Lead, Shop Lead — each position is invited to the leadership team. RIGHT NOW the only person on it is Sean -> the Leadership page is blocked to HIS LOGIN ONLY.
- Weekly WEDNESDAY: the EOS L10 meeting, typically OFF SITE, whole leadership team. Standard EOS agenda (looked up per Sean's instruction, eosworldwide.com): 90 min — Segue 5, Scorecard 5, Rock Review 5, Customer/Employee Headlines 5, To-Do List 5, IDS 60, Conclude 5 (recap to-dos, cascading messages, rate 1-10). Off-track items drop to the Issues List, no discussion in the reporting segments.
- Quarterly + annual meetings: "haven't been very good about" them — Sean flagged as something to work on; standing note on the page.
- Gmail check for "L10" in sean@ (Dec 15 night): returned nothing — no L10 records surfaced. Do not claim otherwise.
- Edit issued: Leadership arrow = the 7 L10 segments; no invented scorecard numbers/rocks.

## Managers (Sean, Dec 15, 2026, 10:57 PM) — two levels: Manager / Writer Manager
- MANAGER day: opens the store first, 7 AM every day -> appointments checked in + morning meeting planned -> audits the day's work paperwork -> helps shop workflow (keeps everybody on the same plan and pathway) -> steps into sales when needed AND gets credit for those sales -> end of day: audit paperwork, verify everybody got their work done -> fills out the manager lead that goes to the owner (already happens).
- Standing responsibilities: hiring, firing, write-ups, sometimes marketing direction. "A whole lot can go into it — that's the basic overview."
- WRITER MANAGER level: named only, NOT dictated — placeholder line, no invented duties.
- For now the Managers page is kept to SEAN only (same owner-only treatment as Leadership).
- Edit issued Dec 15, 10:57 PM. This completes all five pie positions (Sales, Parts, Technicians, Leadership, Managers).
- Manager additions (Sean, Dec 15, 2026, 11:00 PM): opening = everything turned on + reviewing everything while prepping the morning meeting (finger on the pulse); manager LEADS the morning meeting (generated through a George Fix app): day's incoming appointments, previous day's work, upcoming work/new appointments; manager is the BACKUP when the service advisor can't be in; manager holds his team ACCOUNTABLE to the process.
- DRIVE SOURCING (Sean authorized Dec 15, 11:00 PM): Writer/Manager section built from Drive doc "Writer/Manager – Roles & Responsibilities" (Sep 2025) and Store Manager section from "O'Bryan Solutions Store Manager" (Mar 2025), both under the Managers tab. Extracted texts saved: ~/workspace/your_files/writer-manager-roles-drive.txt + store-manager-roles-drive.txt. Other Drive role docs exist (Service Manager Master Standards, Store Manager MLAP, QC Role & Responsibilities, Technician Role & Responsibilities, Parts Manager Role & Responsibilities, Guardrails for a Writer Manager) — not pulled yet.
- NOTE: Store Manager doc says at facility unlocked/operational by 6:30 AM; Sean's Manager dictation says opens 7 AM. Different levels — both kept as written in their sources.
- DRIVE-SOURCED role sections (Sean, Dec 15, 2026, 11:02 PM): Technicians page <- "Technician – Roles & Responsibilities"; Sales page <- "OBryan Solutions - Service Advisor (Master Standards & Accountability Framework)" (7:00 AM ready/uniform; waiter 15-min, drop-off 60-min, show-and-tell 10-min rules; maintenance cutoff 11:30 AM; ticket ownership priorities 1-4; single line of communication; 3Cs estimates); Parts page <- "Parts Manager – Role & Responsibilities" (never place customers on hold per that doc; GP protection; limited sales support). EVERY Drive-sourced section carries Sean's notation: "Responsibilities may include this, plus anything else we deem necessary." Extracts saved in ~/workspace/your_files/ (tech/advisor/parts-roles-drive.txt). No doc literally named "AST" exists — Sean's "AST" maps to the Technician R&R + the A/B/C-Level Technician docs in Drive. Edit issued.
- FRONT OF HOUSE GUIDELINES (Sean, Dec 15, 2026, 11:04 PM): new shared view for Managers/Sales/Parts. Anchor line: "Always refer to The Basics of the Way. Mastering the basics every day masters our process." Break-out panels mined from the EXISTING updated processes (Sean: "we've already updated quite a few of them so work through that"): Payment Acceptance (his dictation: trucking-company cards ONLY on approved accounts like Penske/MWS; all others RoadSync + charge the fee), Deposits, Discounts, Refunds, Loaner Cars, Customer-Supplied Parts, Customer Problems (Make It Happen), Storage Fees, Courier, Diagnostics & Estimates, Penske Jobs, Road Service. Pointer links from Managers/Sales/Parts pages. Edit issued. More little items get added as staff ask them.
- COMPANY STANDARDS dictation (Sean, Dec 15, 2026, 11:17 PM) — building as a new all-staff "Company Standards" view + Technicians panels:
  1-3-1 RULE: one problem, three solutions, pick the easiest, go. Follow the process = praised, never punished. Veer off process = written up.
  HOURS: all staff 7:30 AM-5:00 PM; front of house (parts + advisors) to 5:30 PM; manager to 6:00 PM. Owner lunch varies 1 hr to rest of day by workflow.
  BREAKS: FOH = 15-min morning break, 30-min lunch, 15-min afternoon break. Flat-rate techs: lunch not required, may eat on the go.
  OVERTIME: clock rules apply to all positions; ALL overtime approved in advance.
  PAYROLL: semi-monthly, 2 checks/month; hours submitted EOD on the 15th and 30th/31st. Payday rule: period ends Fri -> paid Mon; Sat -> Mon; Sun -> Fri. Processing time; "stress free, not convenient."
  DAYS OFF: request 3 weeks in advance; no sick time for a planned day off without PTO; PTO = vacation; used-up PTO = vacation not approved.
  BENEFITS/PROBATION: most benefits 60 days, some 90. Write-up in first 90 extends probation +30 days, repeating until a clean 90 days.
  TECH LEARNING: self-learning via ShopCoach/KB; conferences typically 50/50 cost split.
  TECH BILLED HOURS: minimum 32 billed hrs/week = 80% of hours present.
  TECH PREP: look up repair + special tools BEFORE estimating; check if shop has them, note it; send needs up with advisor.
  TOOLS: small hand tools under $100 = technician's own. Shop supplies NO hand/air/impact tools, sockets, wrenches. Must arrive with fully stocked 4-5 drawer roll-around cart or full toolbox, roll-around no exceptions, no handheld/bag.
  ON-CALL: rotates among available techs; after-hours forwards to on-call team, first answer gets it, rolls down the chain; if it reaches Sean, typically cannot accept unless easy + no impact on his morning duties.
  DELEGATION: Store Manager delegates down; technicians cannot delegate up; Parts Assistant/FCA can ask to delegate to QC, usually approved.
  QC DUTIES (under Technicians): loaner check-ins (cleanliness standard, fuel refilled, always clean when required), all company vehicles/property maintained and clean, every customer touch point EXCEPT front customer bathroom (= Parts Assistant / Front Counter Assistant, same role).
- REFUNDS RESTATED (Sean, Dec 15, 2026, 11:17 PM) — QUEUED as the next edit to the FOH Guidelines view (supersedes/refines the /322-based panel built earlier tonight): NO refunds; credit on account only. Authorized repairs + parts ordered = customer pays for what they authorized; labor not charged if the repair hasn't started, but parts must be compensated, period. Simple ordered part that doesn't fit on test fit (e.g. a wheel) = exchange for a like item. TIRES: only warranty is our road hazard / tire protection plan; all other claims incl. treadwear go to the manufacturer, tires must be off the vehicle, proven rotation record + twice-a-year alignment checks + at least one alignment required. Road hazard excludes sidewall damage and run-flats. Operating TPMS expected. Manager discretion applies; Store Manager may spend up to $350 to take care of the customer.
- LOANERS EXPANDED (same dictation): free, but fuel returns at the same level or minimum $5/gallon refill charge; cleaning + damage fees apply, no waiving out of sympathy; loaners owned by an OUTSIDE company, shop pays rent + damages, uncharged damage comes out of O'Bryan's budget and the bonus/commission fund.

---

## GAP FILLS — approved by Sean Dec 16, 2026 ("fill all three gaps from those sources")
These fill the three slots left empty in the Dec 15 build. Sources are Sean's own records, quoted in the gaps packet (opsfix-three-gaps-found, Dec 15). Build them in under Direction #2.

### A. Technicians — the five-part inspection (fills Technicians Steps 1 and 4; relabel "five-step" → "five-part" everywhere)
Source: OpsFix Knowledge #162 "The Five-Part Inspection" (also ShopCoach #480 video / #481 quick reference).
- "This is the inspection you do on every car, every time. It is a no-wrench inspection, it should take about 15 minutes, and it is what drives your tech quote to where it should be."
- The five parts, in order: 1. Walk around · 2. Interior · 3. Test drive · 4. Under hood · 5. Under car
- Habit, verbatim: "do not stop to write things down while you are inspecting. Memorize what you see during each part, then make all your notes after you finish that part."

### B. Parts Step 8 — Cash Drawer Count (verbatim; source: Sean's Drive doc "OAR Deposits, Cash Handling & Reports," Dec 1, 2026)
- Print Tekmetric end-of-day report, then drawer countdown begins
- Starting and ending drawer = $250.00 (5×$20, 5×$10, 11×$5, 27×$1, 40×.25, 50×.10, 40×.05, 100×.01)
- No payouts from the cash drawer — petty cash or credit card only, receipts documented
- Drawer light (<$250): figure out why and fix it; if it can't be made right, make a change order
- Verify cash deposit vs Cash Payments on the EOD report — must match the count sheet
- Petty bag under $500 → cash into petty bag with deposit slip, logged on Petty Cash Log; petty at $500 → deposit slip to CNB
- Checks verified vs EOD, deposit slip to CNB, photocopy with Daily Report
- Both deposits → bag/envelope → CNB night deposit, every day
- Count sheet also records Credit Card, Other Payment, charged-to-AR, cleared-from-AR (all from EOD)
(The source doc's Basecamp scanning and Monday.com lines are struck — dead tools; FileFix is the scanning home. Sean approved the strike Dec 16.)

### C. Parts Step 7 — the cash-count link slot gets the real Tekmetric link (from the same Drive doc)
Tekmetric "Managing the Cash Drawer": https://support.tekmetric.com/hc/en-us/articles/28218034330007-Managing-the-Cash-Drawer

### D. Parts Step 9 — Lead Sheet (from OpsFix Knowledge 340; assembled from records, approved by Sean Dec 16 to fill the panel as-is)
- Sarah files the Parts lead sheet in ShopCoach, daily, before she leaves, every field from the day's real numbers
- It feeds OwnerHQ nightly
- The 9 fields, exact labels: Parts Sold $ MTD · Parts Cost $ MTD · Parts Cost % MTD · Parts Gross Profit $ · Profit $ · Returns/Credits Processed Today · Returns/Credits Received Today · Shop Supplies Purchased Today $ · Cores $ Outstanding
