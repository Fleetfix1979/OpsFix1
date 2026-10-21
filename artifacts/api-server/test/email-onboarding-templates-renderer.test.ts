import assert from "node:assert/strict";
import test from "node:test";

test("built-in onboarding templates retain subjects and describe native OpsFix feedback", async () => {
  const { getDefaultEmailTemplate } =
    await import("../src/lib/emailOnboardingTemplates.ts");

  const expectedSubjects = {
    welcome: "Welcome to OpsFix",
    day2: "A quick OpsFix check-in",
    day7: "How is OpsFix working for you?",
    day14: "Help us improve OpsFix",
    day30: "Your OpsFix feedback matters",
  } as const;

  for (const [step, subject] of Object.entries(expectedSubjects)) {
    const template = getDefaultEmailTemplate(step as keyof typeof expectedSubjects);
    assert.equal(template.subject, subject);
    assert.ok(template.body.length > 0);
    assert.match(template.body, /OpsFix/);
    assert.match(template.body, /feedback/i);
    assert.match(template.body, /no separate (?:account or )?sign-in is needed/i);
    assert.doesNotMatch(template.body, /Share your feedback|feedback widget|follow its sign-in prompt|feedback platform/i);
  }

  const welcome = getDefaultEmailTemplate("welcome");
  assert.match(
    welcome.body,
    /Create your OpsFix account with this exact email address: \{\{email\}\}/,
  );
  assert.match(welcome.body, /Get started: \{\{signupUrl\}\}/);
  assert.match(welcome.body, /Extension instructions: \{\{extensionUrl\}\}/);
  assert.match(welcome.body, /Feedback instructions: \{\{feedbackUrl\}\}/);

  const day2 = getDefaultEmailTemplate("day2");
  assert.match(day2.body, /Sign in: \{\{signInUrl\}\}/);
  assert.match(day2.body, /choose Feedback in the lower-right/);
});

test("template validation accepts only editable plain text and supported body tokens", async () => {
  const { validateEmailTemplate } =
    await import("../src/lib/emailOnboardingTemplates.ts");

  const valid = validateEmailTemplate({
    subject: "A custom welcome",
    body: [
      "Hello {{email}}",
      "{{signupUrl}}",
      "{{signInUrl}}",
      "{{extensionUrl}}",
      "{{feedbackUrl}}",
    ].join("\n"),
  });
  assert.deepEqual(valid, {
    subject: "A custom welcome",
    body: [
      "Hello {{email}}",
      "{{signupUrl}}",
      "{{signInUrl}}",
      "{{extensionUrl}}",
      "{{feedbackUrl}}",
    ].join("\n"),
  });

  assert.throws(
    () =>
      validateEmailTemplate({
        subject: "No {{email}} in subjects",
        body: "Body",
      }),
    /subject|placeholder/i,
  );
  assert.throws(
    () =>
      validateEmailTemplate({
        subject: "Unknown token",
        body: "Hello {{password}}",
      }),
    /unsupported|placeholder/i,
  );
  assert.throws(
    () =>
      validateEmailTemplate({
        subject: "Braces",
        body: "Hello {email}",
      }),
    /supported|placeholder/i,
  );
  assert.throws(
    () =>
      validateEmailTemplate({
        subject: `x${"a".repeat(200)}`,
        body: "Body",
      }),
    /subject/i,
  );
  assert.throws(
    () =>
      validateEmailTemplate({
        subject: "Subject\nInjected header",
        body: "Body",
      }),
    /subject|line/i,
  );
  assert.throws(
    () =>
      validateEmailTemplate({
        subject: "Subject",
        body: "x".repeat(12_001),
      }),
    /body/i,
  );
  assert.throws(
    () =>
      validateEmailTemplate({
        subject: "Subject",
        body: "Body",
        organizationId: 123,
      }),
    /only|subject|body/i,
  );
});

test("rendering substitutes every token, escapes HTML, and preserves mandatory footer links", async () => {
  const { renderEmailContent } =
    await import("../src/lib/emailOnboardingTemplates.ts");

  const rendered = renderEmailContent(
    "welcome",
    "person+tag@example.com",
    "unsubscribe-token",
    {
      subject: 'Welcome <img src=x onerror="alert(1)">',
      body: [
        "<script>alert(1)</script>",
        "Recipient: {{email}}",
        "Sign up: {{signupUrl}}",
        "Sign in: {{signInUrl}}",
        "Extension: {{extensionUrl}}",
        "Feedback: {{feedbackUrl}}",
      ].join("\n"),
    },
  );

  assert.equal(rendered.subject, 'Welcome <img src=x onerror="alert(1)">');
  assert.match(rendered.text, /person\+tag@example\.com/);
  assert.match(
    rendered.text,
    /https:\/\/opsfix\.solutions\/sign-up\?email=person%2Btag%40example\.com/,
  );
  assert.match(rendered.text, /https:\/\/opsfix\.solutions\/sign-in/);
  assert.match(rendered.text, /https:\/\/opsfix\.solutions\/getting-started#extension/);
  assert.match(rendered.text, /https:\/\/opsfix\.solutions\/getting-started#feedback/);
  assert.match(
    rendered.text,
    /https:\/\/opsfix\.solutions\/email-preferences\?token=unsubscribe-token/,
  );

  assert.doesNotMatch(rendered.html, /<script>/i);
  assert.match(rendered.html, /&lt;script&gt;alert\(1\)&lt;\/script&gt;/);
  assert.doesNotMatch(rendered.html, /<img|<script|onerror="/i);
  assert.match(rendered.html, /https:\/\/opsfix\.solutions\/sign-up\?email=person%2Btag%40example\.com/);
  assert.match(rendered.html, /getting-started#extension/);
  assert.match(rendered.html, /getting-started#feedback/);
  assert.match(rendered.html, /email-preferences\?token=unsubscribe-token/);
});

test("plain-text customization cannot remove the protected links or preference footer", async () => {
  const { renderEmailContent } =
    await import("../src/lib/emailOnboardingTemplates.ts");

  const rendered = renderEmailContent("day7", "new@example.com", "token", {
    subject: "Short check-in",
    body: "Owner-authored body with no placeholders.",
  });

  assert.equal(rendered.subject, "Short check-in");
  assert.match(rendered.text, /Owner-authored body with no placeholders/);
  assert.match(rendered.text, /Open OpsFix: https:\/\/opsfix\.solutions\/sign-in/);
  assert.match(rendered.text, /Sign in: https:\/\/opsfix\.solutions\/sign-in/);
  assert.match(
    rendered.text,
    /Extension instructions: https:\/\/opsfix\.solutions\/getting-started#extension/,
  );
  assert.match(
    rendered.text,
    /Feedback instructions: https:\/\/opsfix\.solutions\/getting-started#feedback/,
  );
  assert.match(rendered.html, /Download and install the extension/);
  assert.match(rendered.html, /How to share feedback/);
  assert.match(rendered.html, /Manage OpsFix email preferences/);
});