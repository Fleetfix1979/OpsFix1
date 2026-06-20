import {
  db,
  pool,
  companyTable,
  memosTable,
  valuesTable,
  goalsTable,
  rolesTable,
  playbooksTable,
  meetingsTable,
  projectsTable,
  tasksTable,
  organizationsTable,
} from "@workspace/db";

async function main() {
  console.log("Clearing existing data...");
  // Delete in FK-safe order
  await db.delete(tasksTable);
  await db.delete(projectsTable);
  await db.delete(meetingsTable);
  await db.delete(playbooksTable);
  await db.delete(rolesTable);
  await db.delete(goalsTable);
  await db.delete(valuesTable);
  await db.delete(memosTable);
  await db.delete(companyTable);
  await db.delete(organizationsTable);

  console.log("Seeding organization...");
  const [org] = await db
    .insert(organizationsTable)
    .values({
      name: "O'Bryan Solutions",
      domain: "obryanautorepair.com",
      accessStatus: "free_domain",
      onboardingStatus: "complete",
      trialEndsAt: null,
    })
    .returning();
  if (!org) throw new Error("Failed to create organization");
  const orgId = org.id;
  const withOrg = <T>(rows: T[]): (T & { organizationId: number })[] =>
    rows.map((r) => ({ ...r, organizationId: orgId }));

  console.log("Seeding company...");
  await db.insert(companyTable).values({
    organizationId: orgId,
    name: "O'Bryan Solutions",
    mission:
      "Deliver elite automotive and commercial fleet repair through disciplined process, master craftsmanship, and a single, clear line of communication with every customer.",
    vision:
      "Be the most trusted full-service repair and hydraulics shop in the region — the shop fleets and families rely on to keep them moving.",
    targetMarket:
      "Local vehicle owners, commercial and fleet accounts (Class 4-8 trucks/trailers), and industrial/agricultural equipment operators needing diagnostics, heavy repair, and hydraulic systems work.",
  });

  console.log("Seeding core values...");
  await db.insert(valuesTable).values(withOrg([
    {
      title: "One Line of Communication",
      description:
        "The customer hears one clear voice. Technicians put their expertise into the RO; advisors own the conversation. No mixed messages, ever.",
    },
    {
      title: "Document or It Didn't Happen",
      description:
        "Every finding, measurement, and diagnostic step lives in Tekmetric and Notefix. If it isn't documented digitally, it didn't happen.",
    },
    {
      title: "The 3Cs Standard",
      description:
        "Every estimate line is written in Concern, Cause, and Correction format with a clear Priority level. Clean quotes close deals.",
    },
    {
      title: "Own It Start to Finish",
      description:
        "From greeting to final payment, we own our tickets, our bays, and our outcomes. Customers belong to the company, and we cover for each other.",
    },
    {
      title: "Uniform and Ready",
      description:
        "Full company uniform, on time, clocked in, and operational. Zero tolerance for exceptions — discipline on the floor shows in the work.",
    },
  ]));

  console.log("Seeding goals...");
  await db.insert(goalsTable).values(withOrg([
    {
      title: "50%+ Front-Counter Close Ratio",
      description:
        "Maintain a minimum 50% sales close ratio across the front counter on all presented technician estimates.",
      horizon: "1-year",
      progress: 60,
    },
    {
      title: "Hit ARO and Hours-Billed Targets",
      description:
        "Every tech tier meets weekly flat-rate hour targets; every advisor meets the benchmark Average Repair Order set by the Store Manager.",
      horizon: "1-year",
      progress: 45,
    },
    {
      title: "Grow the Fleet Book",
      description:
        "Expand commercial and fleet accounts through Outside Sales outreach and fill bays with high-revenue heavy repair work.",
      horizon: "3-year",
      progress: 30,
    },
    {
      title: "Regional Hydraulics Authority",
      description:
        "Become the go-to shop for hydraulic testing, repair, and custom hose fabrication for industrial and agricultural operators.",
      horizon: "3-year",
      progress: 25,
    },
    {
      title: "A Self-Running, Elite Organization",
      description:
        "A fully accountable team where every role hits its standards daily without oversight, enabling multi-location growth.",
      horizon: "10-year",
      progress: 15,
    },
  ]));

  console.log("Seeding memos...");
  await db.insert(memosTable).values(withOrg([
    {
      title: "Company-Wide Standards: Non-Negotiables",
      body: "Regardless of rank or role, every team member adheres to the baseline rules: full company uniform at all times, shop production begins strictly at 8:00 AM CST Monday-Friday, clock in/out for every shift with a full 1-hour lunch for hourly staff, and mandatory daily use of the full tech stack (Connecteam, Tekmetric, Shopcoach, Notefix, Fleet Sales Tracker). Anyone driving a company vehicle must run the Federated DriveSafe app with Bluetooth enabled and turn in a daily walk-around and fluid check.",
      author: "Store Manager",
      category: "Policy",
      pinned: true,
    },
    {
      title: "The Single Line of Communication",
      body: "To protect an elite customer experience, technicians must always defer customer questions to the sales/advisor team. Put all expertise into the RO notes — never speak directly to clients about status, diagnoses, or cost. Advisors own the conversation end to end.",
      author: "Store Manager",
      category: "Policy",
      pinned: true,
    },
    {
      title: "Morning Meeting Sequence",
      body: "7:00 AM Sales & Service Advisor Meeting (daily board, targets, ticket logic). 7:30 AM Technician Meeting (carry-overs, parts status, bay targets). 7:45 AM General Staff Meeting (QC and Parts sync on support expectations). Be in uniform and ready before your meeting.",
      author: "Service Manager",
      category: "Operations",
      pinned: false,
    },
    {
      title: "Booking Rules: Say YES to Broke Cars",
      body: "Prioritize vehicles with real mechanical breakdowns over light maintenance. All routine oil changes and standalone inspections are booked for the following morning, no later than 11:30 AM, so light work never bleeds into the techs' lunch schedule.",
      author: "Service Advisor",
      category: "Sales",
      pinned: false,
    },
  ]));

  console.log("Seeding roles...");
  await db.insert(rolesTable).values(withOrg([
    // LEADERSHIP
    {
      title: "Owner / Executive Leadership",
      holder: "Open",
      department: "Leadership",
      reportsTo: null,
      groupKey: "leadership",
      responsibilities:
        "Set company vision, culture, and long-term strategy. Own corporate budgeting guidelines and overall financial health above the store P&L. Approve major capital, expansion, and hiring decisions. Hold the Store Manager accountable to KPIs and protect the brand's reputation and standards across every location.",
      kpis: [
        { name: "Overall Net Profit", target: "Meet/exceed annual plan" },
        { name: "Revenue Growth", target: "Year-over-year increase" },
        { name: "Customer Reputation", target: "4.8+ star average" },
      ],
    },
    {
      title: "General Manager",
      holder: "Open",
      department: "Leadership",
      reportsTo: "Owner / Executive Leadership",
      groupKey: "leadership",
      responsibilities:
        "Audits systems, work orders, calls, and inspections daily. Diagnoses problems in real time and lends support to the leadership team. Makes expense decisions according to company policy. Recruits, onboards, and trains for retention of key players. Reports to the Owner or District Manager.",
      kpis: [
        { name: "Daily Audit Compliance", target: "Systems, WOs, calls, inspections" },
        { name: "Key Player Retention", target: "Hire, train, retain" },
        { name: "Expense Discipline", target: "Within company policy" },
      ],
    },
    {
      title: "Production Lead",
      holder: "Open",
      department: "Leadership",
      reportsTo: "General Manager",
      groupKey: "leadership",
      responsibilities:
        "All revenue is generated in the back of the house. Hires and trains technicians for retention and culture. Assesses individual talents and training needs and builds a training program for each tech. Assigns technician challenge levels and sets production goals for teams and techs. Empowers employees to solve problems, designs workflow management protocol, and tracks key metrics daily in close communication with the Sales Lead.\n\nEvery Car Every Time: inspect every car (do not rely on AWRO) and build a sales strategy for every car — safety first, what will fail next, next neglected maintenance, and the recommended maintenance schedule going forward.\n\nEfficiency = Production: schedule the day around ability not availability, take away distractions, stop verbal communication, coordinate work with parts arrival, and manage the work by operations.",
      kpis: [
        { name: "Every Car Every Time", target: "100% inspected" },
        { name: "Technician Efficiency", target: "Hit production goals" },
        { name: "Declined Service Capture", target: "15-20% recovered" },
      ],
    },
    {
      title: "Sales Lead",
      holder: "Open",
      department: "Leadership",
      reportsTo: "General Manager",
      groupKey: "leadership",
      responsibilities:
        "Drives curb selling, phone call analysis, and phone training. Ensures technician quotes are at expectations and owns gross profit dollars. Trains the sales team and sets goals. Monitors close ratio, CSI, technician inspections, and oil change conversions. Captures 15-20% of declined services and ensures customers are enrolled in the CRM for maintenance. Maintains close communication with the Production Lead and GM.",
      kpis: [
        { name: "Gross Profit Dollars", target: "Meet/exceed goal" },
        { name: "Close Ratio", target: "Hit target" },
        { name: "Declined Service Capture", target: "15-20% enrolled in CRM" },
      ],
    },
    {
      title: "Bookkeeper",
      holder: "Open",
      department: "Leadership",
      reportsTo: "General Manager",
      groupKey: "leadership",
      responsibilities:
        "Records all transactions correctly. Reviews batches and deposits daily and rectifies with the POS back office. Runs payroll, pays invoices, and posts accrual entries.",
      kpis: [
        { name: "Daily Batch & Deposit Review", target: "Reconciled daily" },
        { name: "Payroll Accuracy", target: "On-time, error-free" },
        { name: "POS Reconciliation", target: "Rectified daily" },
      ],
    },
    // MANAGEMENT
    {
      title: "Store Manager",
      holder: "Open",
      department: "Management",
      reportsTo: "Owner / Executive Leadership",
      groupKey: "management",
      responsibilities:
        "Operational and financial captain of the facility. Unlocked and operational by 6:30 AM CST. Leads/audits the morning meeting sequence. Owns the store P&L, sets weekly/monthly gross sales goals, and holds KPIs (50% close ratio, ARO, hours billed per tech). Manages hiring, onboarding, training, discipline, and terminations. Primary enforcer of the Service Advisor Rules of Engagement and final authority on ticket disputes and reassignment.",
      kpis: [
        { name: "Sales Close Ratio", target: "50% minimum" },
        { name: "Store P&L", target: "Meet corporate budget" },
        { name: "Team App Compliance", target: "100%" },
      ],
    },
    {
      title: "Service Manager",
      holder: "Open",
      department: "Management",
      reportsTo: "Store Manager",
      groupKey: "management",
      responsibilities:
        "Controls the heartbeat of the shop floor — translates the Store Manager's financial targets into daily production. Operationally ready by 7:15 AM CST, leads the 7:30 Technician Meeting. 'Return and Report' daily to the Store Manager on hours billed, technician estimates (3Cs verification), ticket delays, and tech-stack/training compliance. Reviews 100% of technician estimates before they hit the counter and maintains live accuracy in Tekmetric.",
      kpis: [
        { name: "Daily Hours Billed", target: "Meet tier targets" },
        { name: "Estimate 3Cs Compliance", target: "100%" },
        { name: "Dashboard Accuracy", target: "Live / real-time" },
      ],
    },
    {
      title: "Parts Manager",
      holder: "Open",
      department: "Management",
      reportsTo: "Store Manager",
      groupKey: "management",
      responsibilities:
        "Owns parts ordering, availability, and core return accountability alongside the Store Manager via filefix.co. Keeps the General Staff Meeting synced on parts statuses and support expectations so bays are never waiting. Manages warranty parts, supplier relationships, and inventory accuracy to protect shop throughput.",
      kpis: [
        { name: "Parts Fill Rate", target: "On-time for daily board" },
        { name: "Core Return Accountability", target: "100% tracked" },
        { name: "Inventory Accuracy", target: "Verified weekly" },
      ],
    },
    // SALES
    {
      title: "Service Advisor",
      holder: "Open",
      department: "Sales",
      reportsTo: "Store Manager",
      groupKey: "sales",
      responsibilities:
        "The face of the company and primary relationship manager. Ready by 7:00 AM CST, attends the Sales meeting. Manages the Tekmetric board ruthlessly to time standards: 15-minute waiter rule, 60-minute drop-off rule, 10-minute show-and-tell. Follows the Rules of Engagement for ticket ownership, books per the maintenance cutoff (11:30 AM), converts technician estimates into clean 3Cs quotes, and owns each ticket from greeting to final payment.",
      kpis: [
        { name: "Close Ratio", target: "50% minimum" },
        { name: "Show & Tell Window", target: "10 minutes" },
        { name: "Average Repair Order", target: "Meet benchmark" },
      ],
    },
    {
      title: "Outside Sales",
      holder: "Open",
      department: "Sales",
      reportsTo: "Store Manager",
      groupKey: "sales",
      responsibilities:
        "Primary driver of B2B business development and fleet account acquisition. Ready by 7:00 AM CST, attends the Sales meeting; route deployment begins at 8:00 AM. Owns the commercial client relationship and fleet ticket from first contact to net-term collection. Logs all touches, leads, and account updates in the Fleet Sales Tracker and coordinates next-day maintenance scheduling with fleet managers.",
      kpis: [
        { name: "New Fleet Accounts", target: "Monthly growth" },
        { name: "Daily Outside Touches", target: "Logged in tracker" },
        { name: "Corporate Close Ratio", target: "50% minimum" },
      ],
    },
    // TECHNICIANS
    {
      title: "A-Level / Master ASE Technician",
      holder: "Open",
      department: "Technicians",
      reportsTo: "Service Manager",
      groupKey: "technicians",
      responsibilities:
        "The diagnostic powerhouse and technical authority of the floor. Master-level electrical, CAN-bus and network faults, module programming/re-flash (PCM/TCM/BCM), internal engine/transmission diagnostics, and high-tier mechanical rebuilds. Mentors B- and C-level techs. In shop by 7:30 AM CST, self-builds structurally perfect Tekmetric estimates in 3Cs format, and delivers bulletproof show-and-tell proof within 10 minutes.",
      kpis: [
        { name: "Flat-Rate Efficiency", target: "Top-tier target" },
        { name: "Diagnostic Accuracy", target: "First-time-right" },
        { name: "Estimate 3Cs Quality", target: "100%" },
      ],
    },
    {
      title: "B-Level Technician",
      holder: "Open",
      department: "Technicians",
      reportsTo: "Service Manager",
      groupKey: "technicians",
      responsibilities:
        "Mechanical backbone of the floor. General repair and mid-level diagnostics: brake systems, 4-wheel alignments, steering/suspension R&R, drivetrain/axles, clutches, and light electrical/drivability (voltage drops, OBD-II codes, sensor verification). In shop by 7:30 AM CST. Independently builds own parts and labor estimates in Tekmetric using the 3Cs format with correct priority routing.",
      kpis: [
        { name: "Flat-Rate Efficiency", target: "Meet tier target" },
        { name: "Inspection Timeliness", target: "15-min waiters" },
        { name: "Self-Estimating", target: "100% own estimates" },
      ],
    },
    {
      title: "C-Level Technician",
      holder: "Open",
      department: "Technicians",
      reportsTo: "Service Manager",
      groupKey: "technicians",
      responsibilities:
        "Maintenance and inspection specialist for high-volume preventative work, fluid exchanges, light R&R, and digital vehicle inspections (DVIs). The shop's most efficient and thorough inspector — spots leaks, worn suspension, failing belts, and tire wear with clear photo/video documentation. Pushes light maintenance through before the 11:30 AM cutoff so lunch schedules are never disrupted.",
      kpis: [
        { name: "Inspection Throughput", target: "Meet daily volume" },
        { name: "DVI Documentation", target: "Clear photo/video" },
        { name: "Flat-Rate Efficiency", target: "Meet tier target" },
      ],
    },
    {
      title: "Diesel Technician (Truck/Trailer)",
      holder: "Open",
      department: "Technicians",
      reportsTo: "Service Manager",
      groupKey: "technicians",
      responsibilities:
        "Commercial fleet power and fluid systems authority. Medium/heavy-duty (Class 4-8) diesel diagnostics, emissions (DPF/DOC/SCR), commercial air brake overhauls, heavy-duty steering/suspension, trailer structural and electrical repair, plus full hydraulic testing, component overhaul, and custom hose fabrication. In shop by 7:30 AM CST. Documents heavy-duty specs (PSI, GPM, relief limits) on every RO.",
      kpis: [
        { name: "Fleet Turnaround", target: "Keep fleets moving" },
        { name: "DOT Safety Compliance", target: "Zero violations" },
        { name: "Self-Estimating", target: "100% own estimates" },
      ],
    },
    {
      title: "Hydraulics & Hose Specialist",
      holder: "Open",
      department: "Technicians",
      reportsTo: "Service Manager",
      groupKey: "technicians",
      responsibilities:
        "Technical authority on high-pressure fluid power systems. Pressure and flow testing, schematic analysis, rebuild of cylinders/pumps/valve banks to OEM spec, and custom high-pressure hose building (NPT, JIC, ORFS, SAE Flange, Metric, BSPP; 2-wire to 6-spiral). Applies routing discipline to eliminate chafing and heat damage. Walk-in hose builds established within 15 minutes; documents live engineering specs on the RO.",
      kpis: [
        { name: "Hose Build Turnaround", target: "15-min walk-ins" },
        { name: "System Test Accuracy", target: "Within OEM spec" },
        { name: "Rework Rate", target: "Near zero" },
      ],
    },
    {
      title: "Quality Control Specialist",
      holder: "Open",
      department: "Technicians",
      reportsTo: "Service Manager",
      groupKey: "technicians",
      responsibilities:
        "Final line of defense for craftsmanship and safety. Ready by 7:45 AM CST for the General Staff Meeting. Actively maintains the Tekmetric board — moves tickets to 'QC Pending,' then 'Passed QC / Ready for Show & Tell' or 'Failed QC / Returned to Bay.' Validates the 3Cs against the RO, verifies fluids, lug torque, zero warning lights, and conducts standardized road tests. Returns vehicles cleaner than they arrived.",
      kpis: [
        { name: "QC Pass Accuracy", target: "Zero comebacks" },
        { name: "Board Status Latency", target: "Real-time updates" },
        { name: "Road Test Coverage", target: "All major repairs" },
      ],
    },
  ]));

  console.log("Seeding playbooks (standards)...");
  await db.insert(playbooksTable).values(withOrg([
    {
      title: "How We Answer the Most Common Questions",
      category: "Team Expectations",
      owner: "Owner",
      description:
        "Standard answers the owner gives to the questions the team asks most often. When you are unsure how to respond to one of these, default to the answer below.",
      steps: [
        'If you find yourself asking "what do you want me to do?" - talk to your shop lead or service manager first. They set the priorities for the work in front of you.',
        "If a vehicle needs additional work, put it on the ticket. The owner reviews it and calls the customer. Document the needed work so it can be approved - never sit on it.",
        "If you are stuck on a decision, 1-3-1 it: bring 1 clearly defined problem, 3 possible solutions, and 1 recommendation. Do not bring a problem without options.",
        "Lead with solutions, not rebuttals. Before explaining why something cannot be done, find a way it can. Bring the fix, not the excuse.",
      ],
    },
    {
      title: "Company-Wide Standards",
      category: "Operations",
      owner: "Store Manager",
      groupKey: "leadership",
      description:
        "Baseline operational rules every team member must follow regardless of rank or role.",
      steps: [
        "Be in full company uniform at all times — no exceptions.",
        "Shop production begins strictly at 8:00 AM CST, Monday through Friday.",
        "Clock in and out every shift; hourly staff take a full 1-hour lunch.",
        "Use the full tech stack daily: Connecteam, Tekmetric, Shopcoach, Notefix, Fleet Sales Tracker.",
        "Company-vehicle drivers run Federated DriveSafe (Bluetooth on) and submit a daily walk-around and fluid check.",
        "Technicians defer all customer questions to the sales/advisor team — one line of communication.",
      ],
    },
    {
      title: "Store Manager Accountability (MLAP)",
      category: "Management",
      owner: "Store Manager",
      groupKey: "management",
      description:
        "How the Store Manager runs culture, finance, talent, and compliance for the facility.",
      steps: [
        "Be unlocked and operational by 6:30 AM CST; lead/audit the morning meeting sequence.",
        "Own the store P&L; review weekly/monthly financials and control labor cost.",
        "Set and hold KPIs: 50% close ratio, ARO benchmark, hours billed per tech tier.",
        "Run hiring, onboarding, training, discipline, and terminations per policy.",
        "Enforce the Rules of Engagement; mediate ticket disputes and authorize reassignment.",
        "Mandate 100% app compliance and master filefix.co for paperwork and core returns.",
      ],
    },
    {
      title: "Service Manager: Return and Report",
      category: "Management",
      owner: "Service Manager",
      groupKey: "management",
      description:
        "Daily production accountability and reporting from the floor to the Store Manager.",
      steps: [
        "Be operationally ready by 7:15 AM CST; organize targets and lead the 7:30 Technician Meeting.",
        "Audit real-time hours billed in Tekmetric against weekly tier targets.",
        "Review 100% of technician estimates before they reach the counter; verify 3Cs and priority levels.",
        "Flag stalled tickets and parts delays to the Store Manager immediately.",
        "Verify Notefix usage, accurate clock-ins, and daily Shopcoach completion; report compliance %.",
        "Return and Report metrics to the Store Manager daily after the meeting block and weekly in summary.",
      ],
    },
    {
      title: "Service Advisor: Rules of Engagement & Workflow",
      category: "Sales",
      owner: "Service Advisor",
      groupKey: "sales",
      description:
        "Ticket ownership hierarchy and the time standards that drive the front counter.",
      steps: [
        "Waiters: initial action within 15 minutes. Drop-offs: evaluation started within 60 minutes.",
        "Show and Tell: package and present findings within 10 minutes of inspection completion.",
        "Ownership priority: (1) customer request, (2) 30-day declined work, (3) scheduled appt, (4) walk-in/online.",
        "Say YES to broke cars; book routine maintenance for next morning, no later than 11:30 AM.",
        "Convert technician notes into clean estimates using the 3Cs format.",
        "Own the ticket from greeting to final payment; designate written coverage before any absence.",
      ],
    },
    {
      title: "Outside Sales: Fleet Acquisition",
      category: "Sales",
      owner: "Outside Sales",
      groupKey: "sales",
      description:
        "Standards for B2B development, fleet ownership, and field operations.",
      steps: [
        "Be ready by 7:00 AM CST for the Sales meeting; deploy to the field at 8:00 AM.",
        "Own the fleet relationship and ticket from first contact through net-term collection.",
        "Target broke cars and heavy commercial repair to fill bays with high-revenue work.",
        "Log every touch, lead, and account update in the Fleet Sales Tracker.",
        "Coordinate next-day maintenance windows with fleet managers (book by 11:30 AM).",
        "Run Federated DriveSafe with Bluetooth on; submit a daily vehicle walk-around report.",
      ],
    },
    {
      title: "Technician Core Standards",
      category: "Technicians",
      owner: "Service Manager",
      groupKey: "technicians",
      description:
        "Baseline disciplines every technician executes daily, regardless of tier or specialty.",
      steps: [
        "Be clocked in, in uniform, and in the shop by 7:30 AM CST for the Technician Meeting.",
        "Complete a digital inspection on every assigned vehicle within board time limits.",
        "Build your own parts and labor estimates inside Tekmetric — do not hand a parts list to the counter.",
        "Document every line item using the 3Cs format: Concern, Cause, Correction.",
        "Assign Priority 1 (safety/imminent), 2 (advanced wear), or 3 (preventative) to every recommendation.",
        "Enter 100% of findings on the RO in Tekmetric/Notefix and defer all customer questions to advisors.",
      ],
    },
    {
      title: "The 3Cs Estimating Standard",
      category: "Technicians",
      owner: "Service Manager",
      groupKey: "technicians",
      description:
        "The universal format for documenting every recommended repair on a repair order.",
      steps: [
        "Concern: state the customer's symptom or the safety/maintenance issue clearly.",
        "Cause: identify the verified root cause with precision measurements and data.",
        "Correction: describe the exact repair, parts, and labor required.",
        "Attach photos, video, scan data, or pressure/flow metrics as proof.",
        "Set the Priority level (1, 2, or 3) so advisors and customers can triage.",
        "Package cleanly so the advisor can present a seamless show-and-tell.",
      ],
    },
    {
      title: "Quality Control & Board Workflow",
      category: "Technicians",
      owner: "Quality Control Specialist",
      groupKey: "technicians",
      description:
        "Final verification standards and live board maintenance that keep the counter accurate.",
      steps: [
        "Be ready by 7:45 AM CST for the General Staff Meeting.",
        "Move finished jobs from 'In-Progress' to 'QC Pending' the moment a tech completes them.",
        "Validate the 3Cs against the RO: Concern solved, Cause eradicated, Correction to spec.",
        "Verify fluids, lug torque, zero warning lights, and run a post-repair scan if required.",
        "Conduct a standardized road test on all major mechanical, steering, suspension, and brake repairs.",
        "Update the board to 'Passed QC' or 'Failed QC / Returned to Bay'; return the vehicle cleaner than it arrived.",
      ],
    },
  ]));

  console.log("Seeding meetings...");
  await db.insert(meetingsTable).values(withOrg([
    {
      title: "Sales & Service Advisor Meeting",
      cadence: "daily",
      owner: "Store Manager",
      groupKey: "sales",
      nextDate: null,
      agenda:
        "7:00 AM CST. Review the daily board, set daily sales targets, and run logic checks on ticket assignments and ownership.",
    },
    {
      title: "Technician Meeting",
      cadence: "daily",
      owner: "Service Manager",
      groupKey: "technicians",
      nextDate: null,
      agenda:
        "7:30 AM CST. Review carry-overs, confirm parts statuses, and set explicit daily bay production targets.",
    },
    {
      title: "General Staff Meeting",
      cadence: "daily",
      owner: "Store Manager",
      groupKey: "management",
      nextDate: null,
      agenda:
        "7:45 AM CST. Sync Quality Control and Parts Managers on support expectations, projected completions, and waiter schedules.",
    },
    {
      title: "Leadership Sync",
      cadence: "weekly",
      owner: "Store Manager",
      groupKey: "leadership",
      nextDate: null,
      agenda:
        "Weekly leadership review with the Service Manager and Parts Manager: P&L, sales pacing, staffing, and policy rollouts.",
    },
  ]));

  console.log("Seeding projects...");
  const [rollout] = await db
    .insert(projectsTable)
    .values({
      organizationId: orgId,
      name: "Tech Stack Compliance Rollout",
      description:
        "Drive 100% daily adoption of Connecteam, Tekmetric, Shopcoach, Notefix, Fleet Sales Tracker, and Federated DriveSafe across the team.",
      status: "active",
      owner: "Store Manager",
      dueDate: null,
    })
    .returning();

  const [reModel] = await db
    .insert(projectsTable)
    .values({
      organizationId: orgId,
      name: "Rules of Engagement Training",
      description:
        "In-person huddles to train and secure 100% sign-off on the Service Advisor Rules of Engagement and ticket ownership policy.",
      status: "planning",
      owner: "Store Manager",
      dueDate: null,
    })
    .returning();

  if (rollout) {
    await db.insert(tasksTable).values(withOrg([
      { projectId: rollout.id, title: "Audit current app login compliance per employee", done: true, assignee: "Service Manager" },
      { projectId: rollout.id, title: "Verify daily Shopcoach micro-learning completion", done: false, assignee: "Service Manager" },
      { projectId: rollout.id, title: "Confirm DriveSafe active on all company-vehicle drivers", done: false, assignee: "Store Manager" },
      { projectId: rollout.id, title: "Report weekly compliance percentage", done: false, assignee: "Service Manager" },
    ]));
  }

  if (reModel) {
    await db.insert(tasksTable).values(withOrg([
      { projectId: reModel.id, title: "Schedule Week 3 operational review huddle", done: false, assignee: "Store Manager" },
      { projectId: reModel.id, title: "Walk team through ticket ownership priority hierarchy", done: false, assignee: "Store Manager" },
      { projectId: reModel.id, title: "Log completions and secure 100% sign-off", done: false, assignee: "Store Manager" },
    ]));
  }

  console.log("Seed complete.");
  await pool.end();
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
