/**
 * First-run educational drafts. These are product guidance, not a substitute
 * for a customer's own policies. Persist once; never overwrite an admin edit.
 */
export const DEFAULT_PLATFORM_TIPS: { subject: string; body: string }[] = [
  {
    subject: "OpsFix tip: Ask a specific question",
    body: [
      "A clear question makes it easier to find the right company procedure.",
      "Open Ask the Playbook from your dashboard. Instead of asking “What should I do?”, describe the task and what you need to know. For example: “Where is our customer check-in procedure, and what information do I need before handing off the job?”",
      "Read the referenced procedure before acting. If the answer is missing, unclear, or conflicts with company instructions, ask your lead or manager. An AI answer is not approval to perform work.",
      "Try it this week: look up one routine question before your next handoff.",
    ].join("\n\n"),
  },
  {
    subject: "OpsFix tip: Find the source, not just the answer",
    body: [
      "Your company's Knowledge section is the place to look for the written information behind a task.",
      "Open Knowledge and search using the words your team uses for the job, tool, or procedure. Open the relevant article and read the surrounding instructions, not just a matching sentence.",
      "If you cannot find the procedure or it appears out of date, tell your company owner or lead what you searched for and what is missing. Do not fill a policy gap with a guess.",
      "Try it this week: find the source document for one task you perform regularly.",
    ].join("\n\n"),
  },
  {
    subject: "OpsFix tip: Read the playbook before you start",
    body: [
      "Playbooks help your team carry out repeatable work consistently.",
      "Open Playbooks and choose the procedure relevant to your work. Read the complete sequence before beginning, including any required preparation, approvals, or checks.",
      "Follow the steps within your training and authority. If a step is unclear, pause the affected work and ask your lead rather than assuming that the next step is safe.",
      "Try it this week: review one familiar procedure and check whether you have been skipping a documented step.",
    ].join("\n\n"),
  },
  {
    subject: "OpsFix tip: Make the next action clear",
    body: [
      "A useful action item tells someone what needs to happen next.",
      "Open Accountability and review the items available to you. Check what the action is, who is responsible, and when it is due. If you have permission to update an item, keep its progress accurate.",
      "When you are blocked, explain the specific information or decision you need to the person responsible. Do not mark work complete just because you have handed off a question.",
      "Try it this week: identify your next action and any missing information before your next team check-in.",
    ].join("\n\n"),
  },
  {
    subject: "OpsFix tip: Check your team's memos",
    body: [
      "A short review of company memos can prevent a missed change from becoming a repeated mistake.",
      "Open Memos and read the updates relevant to your work. Notice what changed, who it applies to, and whether there is an action you need to take.",
      "If a memo changes how you do a task but the related procedure seems different, ask your lead to clarify which instruction applies. Do not assume a general product tip replaces a company memo.",
      "Try it this week: review your company's memos before your next shift or team meeting.",
    ].join("\n\n"),
  },
  {
    subject: "OpsFix tip: Use your company's app links",
    body: [
      "The Apps section helps you find the tools your company has made available in OpsFix.",
      "Open Apps and use the relevant company-provided link for the task. Access to OpsFix does not necessarily grant access to every linked service; those tools may require their own approved account.",
      "If a link is missing or does not work, tell your company owner which tool you need and what happened. Never borrow someone else's login or share passwords in a message.",
      "Try it this week: find the approved link for a tool you use regularly.",
    ].join("\n\n"),
  },
  {
    subject: "OpsFix tip: Know your role and where to ask for help",
    body: [
      "Knowing who is responsible makes handoffs and questions easier.",
      "Review the role and team information available to you in OpsFix. Use it to understand your responsibilities and who should receive a question or decision request.",
      "The pages and information you can access depend on your company's setup and your assigned permissions. If something needed for your work is unavailable, ask your company owner to check your access rather than using another person's account.",
      "Try it this week: identify the right person to contact for one decision outside your authority.",
    ].join("\n\n"),
  },
  {
    subject: "OpsFix tip: Review the next step on a project",
    body: [
      "Projects are easier to move forward when the next step is visible and current.",
      "If your role has access to Projects, open a project you are involved in and review its current work. Confirm the next action and communicate any blocker to the person responsible.",
      "Keep updates specific: what is finished, what remains, and what decision or help is needed. Only change information you are authorized to manage.",
      "Try it this week: prepare a brief, factual progress update before your next project conversation.",
    ].join("\n\n"),
  },
];