import assert from "node:assert/strict";
import test from "node:test";

test("OpsFix onboarding is restricted to the verified company domain", async () => {
  const { isEligibleEmailOnboarding } =
    await import("../src/lib/emailOnboardingPolicy.ts");
  assert.equal(
    isEligibleEmailOnboarding(
      { domain: "obryanautorepair.com" },
      "new.hire@obryanautorepair.com",
    ),
    true,
  );
  assert.equal(
    isEligibleEmailOnboarding(
      { domain: "other-company.example" },
      "new.hire@obryanautorepair.com",
    ),
    false,
  );
  assert.equal(
    isEligibleEmailOnboarding(
      { domain: "obryanautorepair.com" },
      "external@example.com",
    ),
    false,
  );
});

test("all provider scheduled times are fixed relative to the enrollment event", async () => {
  const { scheduledAtForStep } =
    await import("../src/lib/emailOnboardingTemplates.ts");
  const startedAt = new Date("2026-01-01T12:00:00.000Z");
  assert.equal(
    scheduledAtForStep(startedAt, "welcome").toISOString(),
    "2026-01-01T12:00:00.000Z",
  );
  assert.equal(
    scheduledAtForStep(startedAt, "day2").toISOString(),
    "2026-01-03T12:00:00.000Z",
  );
  assert.equal(
    scheduledAtForStep(startedAt, "day30").toISOString(),
    "2026-01-31T12:00:00.000Z",
  );
});

test("Resend transport failures distinguish safe retry from ambiguous delivery", async () => {
  const { ResendHttpError, classifyProviderFailure } =
    await import("../src/lib/resendProvider.ts");
  assert.equal(
    classifyProviderFailure(new ResendHttpError(429, "rate limited")),
    "retryable",
  );
  assert.equal(
    classifyProviderFailure(new ResendHttpError(422, "not schedulable yet")),
    "definite",
  );
  assert.equal(classifyProviderFailure(new Error("socket reset")), "ambiguous");
});
