export const DEFAULT_PUBLIC_URL = "https://opsfix.solutions";
export const STEPS = ["welcome", "day2", "day7", "day14", "day30"] as const;
export type Step = (typeof STEPS)[number];

const STEP_DAYS: Record<Step, number> = {
  welcome: 0,
  day2: 2,
  day7: 7,
  day14: 14,
  day30: 30,
};

const SUBJECTS: Record<Step, string> = {
  welcome: "Welcome to OpsFix",
  day2: "A quick OpsFix check-in",
  day7: "How is OpsFix working for you?",
  day14: "Help us improve OpsFix",
  day30: "Your OpsFix feedback matters",
};

function publicUrl(): string {
  const configured = process.env.OPSFIX_PUBLIC_URL?.trim() || DEFAULT_PUBLIC_URL;
  let parsed: URL;
  try {
    parsed = new URL(configured);
  } catch {
    throw new Error("OPSFIX_PUBLIC_URL must be a valid HTTPS OpsFix URL");
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "opsfix.solutions") {
    throw new Error(
      "OPSFIX_PUBLIC_URL must use https://opsfix.solutions; refusing a non-production email link",
    );
  }
  return parsed.toString().replace(/\/$/, "");
}

function addDays(date: Date, days: number): Date {
  return new Date(date.getTime() + days * 24 * 60 * 60 * 1000);
}

export function scheduledAtForStep(startedAt: Date, step: Step): Date {
  return addDays(startedAt, STEP_DAYS[step]);
}

function copyForHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\n/g, "<br />");
}

export function renderEmailContent(
  step: Step,
  recipient: string,
  unsubscribeToken: string,
): { subject: string; text: string; html: string } {
  const base = publicUrl();
  const signupUrl = `${base}/sign-up?email=${encodeURIComponent(recipient)}`;
  const extensionUrl = `${base}/getting-started#extension`;
  const feedbackUrl = `${base}/getting-started#feedback`;
  const preferencesUrl = `${base}/email-preferences?token=${encodeURIComponent(unsubscribeToken)}`;

  const welcome = [
    "OpsFix is the operating system for your team's standards, playbooks, accountability, and day-to-day decisions.",
    `Create your OpsFix account with this exact email address: ${recipient}. Sign up with your own password; OpsFix will never email you a password.`,
    "When you need an answer, Ask assistant checks your company's documented standards and shows the source it used. It is not a replacement for checking the standard itself.",
    `Get started: ${signupUrl}`,
    "",
    "Chrome extension: download the ZIP from the Getting Started page, unzip it, open chrome://extensions, turn on Developer mode, choose Load unpacked, and select the unzipped folder containing manifest.json. Keep that folder in place. A managed computer may require IT to approve it. Configure the extension to use https://opsfix.solutions.",
    `Extension instructions: ${extensionUrl}`,
    "",
    "Feedback: choose Share your feedback in the lower-right of OpsFix to report bugs, missing or outdated documentation, and improvements. Follow the sign-in prompt if one appears; the feedback platform may require its own sign-in. Include a screenshot when useful and describe the expected result. Never include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
    `Feedback instructions: ${feedbackUrl}`,
  ].join("\n");
  const checkins: Record<Exclude<Step, "welcome">, string> = {
    day2: [
      "This is a quick OpsFix check-in. If you have not signed in yet, use your exact work email and create your own password—no password is sent by email.",
      `Sign in: ${base}/sign-in`,
      "Try Ask assistant and check the cited company standard before acting. If anything is confusing or missing, choose Share your feedback in the lower-right of OpsFix and follow its sign-in prompt if shown.",
    ].join("\n"),
    day7: [
      "How is OpsFix fitting into your work? We welcome general feedback about what is useful, confusing, missing, outdated, or worth improving.",
      `Share feedback: ${feedbackUrl}`,
      "Choose Share your feedback in the lower-right of OpsFix and follow its sign-in prompt if shown. Include a screenshot when useful and the expected result. Do not include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
    ].join("\n"),
    day14: [
      "Help us improve OpsFix. Please share general feedback about the product, its documentation, and the clarity of the standards it helps you find.",
      `Share feedback: ${feedbackUrl}`,
      "Choose Share your feedback in the lower-right of OpsFix and follow its sign-in prompt if shown. Include a screenshot when useful and the expected result. Do not include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
    ].join("\n"),
    day30: [
      "A final onboarding check-in: what should OpsFix make easier for your team next?",
      `Share feedback: ${feedbackUrl}`,
      "Tell us about bugs, missing or outdated documentation, or improvements through Share your feedback in the lower-right of OpsFix; follow its sign-in prompt if shown. Include a screenshot when useful and the expected result. Do not include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
    ].join("\n"),
  };
  const text = step === "welcome" ? welcome : checkins[step];
  return {
    subject: SUBJECTS[step],
    text: `${text}\n\nManage OpsFix email preferences: ${preferencesUrl}`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.5;max-width:680px"><h2>${SUBJECTS[step]}</h2><p>${copyForHtml(text)}</p><p><a href="${step === "welcome" ? signupUrl : `${base}/sign-in`}">Open OpsFix</a> &nbsp;|&nbsp; <a href="${extensionUrl}">Download and install the extension</a> &nbsp;|&nbsp; <a href="${feedbackUrl}">How to share feedback</a></p><p><a href="${preferencesUrl}">Manage OpsFix email preferences</a></p></div>`,
  };
}