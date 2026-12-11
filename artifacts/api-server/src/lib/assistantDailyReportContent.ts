const TIME_ZONE = "America/Chicago";
const centralParts = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE, year: "numeric", month: "2-digit", day: "2-digit",
  hour: "2-digit", hourCycle: "h23",
});
const displayTime = new Intl.DateTimeFormat("en-US", {
  timeZone: TIME_ZONE, month: "short", day: "numeric", year: "numeric",
  hour: "numeric", minute: "2-digit", timeZoneName: "short",
});

function dateParts(date: Date) {
  return Object.fromEntries(centralParts.formatToParts(date).map((part) => [part.type, part.value]));
}

function noon(year: number, month: number, day: number): Date {
  // At 18:00 UTC Chicago is either noon (CST) or 13:00 (CDT).
  // Evaluate the offset on the destination date, not today's offset.
  const candidate = new Date(Date.UTC(year, month - 1, day, 18));
  const localHour = Number(dateParts(candidate).hour);
  return new Date(candidate.getTime() + (12 - localHour) * 3600_000);
}

/** Most recent completed local-noon-to-local-noon interval; DST days may be 23/25 hours. */
export function dailyReportWindow(now: Date): { start: Date; end: Date } {
  const parts = dateParts(now);
  let end = noon(Number(parts.year), Number(parts.month), Number(parts.day));
  if (end > now) {
    const previousDay = new Date(Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day) - 1));
    end = noon(previousDay.getUTCFullYear(), previousDay.getUTCMonth() + 1, previousDay.getUTCDate());
  }
  const endParts = dateParts(end);
  const previousDay = new Date(Date.UTC(Number(endParts.year), Number(endParts.month) - 1, Number(endParts.day) - 1));
  return {
    start: noon(previousDay.getUTCFullYear(), previousDay.getUTCMonth() + 1, previousDay.getUTCDate()),
    end,
  };
}

export type DailyReportQuestion = {
  userName: string;
  question: string;
  outcome: string;
  askedAt: Date;
};

function outcomeLabel(outcome: string): string {
  if (outcome === "grounded") return "Company playbook";
  if (outcome === "web") return "AI + web guidance";
  if (outcome === "general_ai") return "General AI guidance";
  if (outcome === "dead_end" || outcome === "error") return "No usable answer / error";
  if (outcome === "narrowing") return "Clarifying question (narrowing)";
  return "Unknown outcome";
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[character]!);
}

export function renderDailyReport(
  company: string,
  window: { start: Date; end: Date },
  questions: DailyReportQuestion[],
): { subject: string; html: string; text: string } {
  const date = new Intl.DateTimeFormat("en-US", {
    timeZone: TIME_ZONE, month: "short", day: "numeric", year: "numeric",
  }).format(window.end);
  const subject = `OpsFix — Daily Ask the Playbook report — ${date}`;
  const range = `${displayTime.format(window.start)} to ${displayTime.format(window.end)} (end exclusive)`;
  const grounded = questions.filter((question) => question.outcome === "grounded").length;
  const outside = questions.filter((question) => ["web", "general_ai"].includes(question.outcome)).length;
  const unresolved = questions.length - grounded - outside;
  const summary = `${questions.length} questions · ${grounded} company playbook · ${outside} AI/web guidance · ${unresolved} unresolved`;
  const notice = "Includes submitted questions from both the browser extension and OpsFix. The log does not distinguish them. Question text is recorded up to 500 characters. Answer source does not guarantee answer accuracy.";
  const text = [
    `${company} — Daily Ask the Playbook report`, range, summary, "",
    ...(questions.length ? questions.map((question) =>
      `${displayTime.format(question.askedAt)} | ${question.userName || "Unknown user"} | ${outcomeLabel(question.outcome)}\n${question.question}`,
    ) : ["No questions were recorded during this period."]),
    "", notice,
  ].join("\n\n");
  const rows = questions.map((question) => `<tr>
    <td style="padding:12px;border-bottom:1px solid #ddd;vertical-align:top">${escapeHtml(displayTime.format(question.askedAt))}</td>
    <td style="padding:12px;border-bottom:1px solid #ddd;vertical-align:top">${escapeHtml(question.userName || "Unknown user")}</td>
    <td style="padding:12px;border-bottom:1px solid #ddd;vertical-align:top;white-space:pre-wrap;overflow-wrap:anywhere">${escapeHtml(question.question)}</td>
    <td style="padding:12px;border-bottom:1px solid #ddd;vertical-align:top">${escapeHtml(outcomeLabel(question.outcome))}</td>
  </tr>`).join("");
  const html = `<!doctype html><html><body style="margin:0;padding:24px;font:15px Arial,sans-serif;color:#172033;background:#f5f6fa">
    <main style="max-width:960px;margin:auto;background:#fff;padding:24px;border-radius:12px">
    <p style="color:#5145cd;font-weight:bold">OpsFix</p><h1 style="font-size:24px">Daily Ask the Playbook report</h1>
    <h2 style="font-size:18px">${escapeHtml(company)}</h2><p>${escapeHtml(range)}</p>
    <p style="padding:16px;background:#f0efff">${escapeHtml(summary)}</p>
    ${questions.length ? `<table style="width:100%;border-collapse:collapse;font-size:14px"><thead><tr>
      <th style="text-align:left;padding:12px">Time (Central)</th><th style="text-align:left;padding:12px">Asked by</th>
      <th style="text-align:left;padding:12px">Question</th><th style="text-align:left;padding:12px">Answer source</th>
      </tr></thead><tbody>${rows}</tbody></table>` : "<p>No questions were recorded during this period.</p>"}
    <p style="font-size:12px;color:#637083;margin-top:24px">${escapeHtml(notice)}</p></main></body></html>`;
  return { subject, html, text };
}
