export const MORNING_SCHEDULE_TITLE = "O'Bryan Solutions — Confirmed Opening and Morning Meeting Schedule";

export const MORNING_SCHEDULE_ARTICLE = {
  title: MORNING_SCHEDULE_TITLE,
  source: "Standard",
  category: "Operations",
  groupKey: null,
  summary: "Shop opens at 7:00 AM. Advisor & Sales meeting starts at 7:15 AM. Technician meeting starts at 7:30 AM.",
  body: `## Opening and morning meetings

- **7:00 AM** — shop opens; the store must be unlocked and operational.
- **7:15 AM** — Advisor & Sales meeting starts.
- **7:30 AM** — Technician meeting starts.

This schedule supersedes older instructions requiring the manager to have the shop unlocked and operational at 6:30 AM, opening the shop at 7:15 AM, or starting the Advisor & Sales meeting at 7:00 AM.

The General Staff meeting at 7:45 AM and production start at 8:00 AM are unchanged. This update does not change lunch, break, payroll, or diagnostic-fee policies.`,
};

/** Correct only the explicit schedule conflicts; preserve unrelated times and policy. */
export function correctMorningSchedule(text: string, title = ""): string {
  let result = text
    .replace(/([^\n.!?]*(?:unlock|operational|arrival|manager.ready)[^\n.!?]*?)6:30(\s*AM)/gi, "$17:00$2")
    .replace(/7:00(\s*AM(?:\s*CST)?)(?=[^\n.!?]{0,85}(?:Sales|Advisor)[^\n.!?]{0,30}meeting)/gi, "7:15$1");
  if (/shop opening procedure|opening checklist/i.test(title)) {
    result = result
      .replace(/(open (?:no later than|by) (?:\*\*)?)7:15(\s*am)/gi, "$17:00$2")
      .replace(/(\*\*)7:15(\s*am\*\* — store open)/gi, "$17:00$2")
      .replace(/\*\*7:30 am\*\* — start the morning meeting\./gi,
        "**7:15 am** — Advisor & Sales meeting starts.\n- **7:30 am** — Technician meeting starts.")
      .replace(/morning meeting at 7:30 am/gi,
        "Advisor & Sales meeting at 7:15 am, Technician meeting at 7:30 am");
  }
  return result;
}
