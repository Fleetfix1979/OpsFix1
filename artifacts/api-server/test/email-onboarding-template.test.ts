import assert from "node:assert/strict";
import test from "node:test";

test("custom onboarding content is escaped and immutable links are appended", async () => {
  const { renderTemplateContent } =
    await import("../src/lib/emailOnboardingTemplates.ts");
  const rendered = renderTemplateContent(
    "welcome",
    `<img src=x onerror=alert(1)>`,
    `Hello <script>alert("x")</script>`,
    "recipient@example.test",
    "preview-token-not-active",
  );

  assert.doesNotMatch(rendered.html, /<script>|<img /);
  assert.match(rendered.html, /&lt;script&gt;/);
  assert.match(rendered.html, /recipient%40example\.test/);
  assert.match(rendered.html, /preview-token-not-active/);
  assert.match(rendered.text, /Extension instructions:/);
  assert.match(rendered.text, /Feedback instructions:/);
  assert.match(rendered.text, /Manage OpsFix email preferences:/);
});

test("template input enforces non-empty, single-line, bounded plain text", async () => {
  const { validateEmailTemplateInput, EmailTemplateValidationError } =
    await import("../src/lib/emailOnboardingTemplateStore.ts");

  assert.deepEqual(
    validateEmailTemplateInput({ subject: "  Subject  ", body: "Body" }),
    { subject: "Subject", body: "Body" },
  );
  for (const input of [
    { subject: "\n", body: "Body" },
    { subject: "Subject\n", body: "Body" },
    { subject: "Subject", body: " \t" },
    { subject: "Subject", body: "x".repeat(12_001) },
  ]) {
    assert.throws(
      () => validateEmailTemplateInput(input),
      EmailTemplateValidationError,
    );
  }
});

test("default preview has only explicit test recipient and inactive token", async () => {
  const { defaultEmailTemplate } =
    await import("../src/lib/emailOnboardingTemplates.ts");
  const { previewEmailTemplate } =
    await import("../src/lib/emailOnboardingTemplateStore.ts");
  const template = defaultEmailTemplate("day7");
  const preview = previewEmailTemplate("day7", template);
  const welcomePreview = previewEmailTemplate(
    "welcome",
    defaultEmailTemplate("welcome"),
  );

  assert.match(preview.html, /https:\/\/opsfix\.solutions\/sign-in/);
  assert.match(welcomePreview.html, /recipient%40example\.test/);
  assert.match(preview.html, /preview-token-not-active/);
  assert.doesNotMatch(preview.html, /new\.hire@|unsubscribeTokenHash/);
});
