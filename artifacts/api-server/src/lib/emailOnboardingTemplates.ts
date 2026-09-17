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

export const DEFAULT_SUBJECTS: Record<Step, string> = {
  welcome: "Welcome to OpsFix",
  day2: "A quick OpsFix check-in",
  day7: "How is OpsFix working for you?",
  day14: "Help us improve OpsFix",
  day30: "Your OpsFix feedback matters",
};

const DEFAULT_BODIES: Record<Step, string> = {
  welcome: [
    "OpsFix is the operating system for your team's standards, playbooks, accountability, and day-to-day decisions.",
    "Create your OpsFix account with your exact work email address. Sign up with your own password; OpsFix will never email you a password.",
    "When you need an answer, Ask assistant checks your company's documented standards and shows the source it used. It is not a replacement for checking the standard itself.",
    "",
    "Chrome extension: download the ZIP from the Getting Started page, unzip it, open chrome://extensions, turn on Developer mode, choose Load unpacked, and select the unzipped folder containing manifest.json. Keep that folder in place. A managed computer may require IT to approve it. Configure the extension to use https://opsfix.solutions.",
    "",
    "Feedback: choose Share your feedback in the lower-right of OpsFix to report bugs, missing or outdated documentation, and improvements. Follow the sign-in prompt if one appears; the feedback platform may require its own sign-in. Include a screenshot when useful and describe the expected result. Never include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
  ].join("\n"),
  day2: [
    "This is a quick OpsFix check-in. If you have not signed in yet, use your exact work email and create your own password—no password is sent by email.",
    "Try Ask assistant and check the cited company standard before acting. If anything is confusing or missing, choose Share your feedback in the lower-right of OpsFix and follow its sign-in prompt if shown.",
  ].join("\n"),
  day7: [
    "How is OpsFix fitting into your work? We welcome general feedback about what is useful, confusing, missing, outdated, or worth improving.",
    "Choose Share your feedback in the lower-right of OpsFix and follow its sign-in prompt if shown. Include a screenshot when useful and the expected result. Do not include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
  ].join("\n"),
  day14: [
    "Help us improve OpsFix. Please share general feedback about the product, its documentation, and the clarity of the standards it helps you find.",
    "Choose Share your feedback in the lower-right of OpsFix and follow its sign-in prompt if shown. Include a screenshot when useful and the expected result. Do not include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
  ].join("\n"),
  day30: [
    "A final onboarding check-in: what should OpsFix make easier for your team next?",
    "Tell us about bugs, missing or outdated documentation, or improvements through Share your feedback in the lower-right of OpsFix; follow its sign-in prompt if shown. Include a screenshot when useful and the expected result. Do not include passwords or customer-sensitive data. If the widget is not visible, ask your manager for the fallback process.",
  ].join("\n"),
};

export function defaultEmailTemplate(step: Step): {
  subject: string;
  body: string;
} {
  return { subject: DEFAULT_SUBJECTS[step], body: DEFAULT_BODIES[step] };
}

function publicUrl(): string {
  const configured =
    process.env.OPSFIX_PUBLIC_URL?.trim() || DEFAULT_PUBLIC_URL;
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
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;")
    .replace(/\n/g, "<br />");
}

function immutableLinks(
  step: Step,
  base: string,
  recipient: string,
  unsubscribeToken: string,
): {
  text: string;
  html: string;
} {
  const signupUrl = `${base}/sign-up?email=${encodeURIComponent(recipient)}`;
  const signInUrl = `${base}/sign-in`;
  const extensionUrl = `${base}/getting-started#extension`;
  const feedbackUrl = `${base}/getting-started#feedback`;
  const preferencesUrl = `${base}/email-preferences?token=${encodeURIComponent(unsubscribeToken)}`;
  const openUrl = step === "welcome" ? signupUrl : signInUrl;

  return {
    text: [
      step === "welcome"
        ? `Get started: ${signupUrl}`
        : `Sign in: ${signInUrl}`,
      `Extension instructions: ${extensionUrl}`,
      `Feedback instructions: ${feedbackUrl}`,
      `Manage OpsFix email preferences: ${preferencesUrl}`,
    ].join("\n"),
    html: `<p><a href="${openUrl}">${step === "welcome" ? "Create your OpsFix account" : "Sign in to OpsFix"}</a> &nbsp;|&nbsp; <a href="${extensionUrl}">Download and install the extension</a> &nbsp;|&nbsp; <a href="${feedbackUrl}">How to share feedback</a></p><p><a href="${preferencesUrl}">Manage OpsFix email preferences</a></p>`,
  };
}

export function renderTemplateContent(
  step: Step,
  subject: string,
  body: string,
  recipient: string,
  unsubscribeToken: string,
): { subject: string; text: string; html: string } {
  const base = publicUrl();
  const links = immutableLinks(step, base, recipient, unsubscribeToken);
  return {
    subject,
    text: `${body}\n\n${links.text}`,
    html: `<div style="font-family:Arial,sans-serif;line-height:1.5;max-width:680px"><h2>${copyForHtml(subject)}</h2><p>${copyForHtml(body)}</p>${links.html}</div>`,
  };
}

export function renderEmailContent(
  step: Step,
  recipient: string,
  unsubscribeToken: string,
): { subject: string; text: string; html: string } {
  const template = defaultEmailTemplate(step);
  return renderTemplateContent(
    step,
    template.subject,
    template.body,
    recipient,
    unsubscribeToken,
  );
}
