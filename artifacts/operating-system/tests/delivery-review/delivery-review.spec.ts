import { test, expect, delivery, timestamp } from "./fixtures";
import type { Page } from "@playwright/test";

async function openReview(page: Page) {
  await page.goto("/");
  await page.getByRole("tab", { name: "Delivery Review" }).click();
  await expect(page.getByRole("table")).toBeVisible();
}
const row = (page: Page, id = 101) =>
  page.getByRole("row").filter({ has: page.getByRole("cell", { name: String(id), exact: true }) });

test("retry requires explicit confirmation; cancel sends nothing; pending disables duplicates", async ({ page, mock }) => {
  await openReview(page);
  await page.getByRole("button", { name: "Retry Delivery 101", exact: true }).click();
  const dialog = page.getByRole("dialog", { name: "Confirm Safe Retry" });
  await expect(dialog).toContainText("Provider ID: None");
  await expect(dialog).toContainText("Current Status: failed");
  await expect(dialog).toContainText("Acceptance: not accepted");
  await expect(dialog).toContainText("Reconciliation: not checked");
  await expect(dialog).toContainText("23-hour safety window");
  expect(mock.calls.filter(c => c.method === "POST")).toEqual([]);
  await dialog.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(dialog).not.toBeVisible();
  expect(mock.calls.filter(c => c.method === "POST")).toEqual([]);
  await page.getByRole("button", { name: "Retry Delivery 101", exact: true }).click();
  mock.delayAction = true;
  await dialog.getByRole("button", { name: "Confirm Retry", exact: true }).click();
  await expect(dialog.getByRole("button", { name: "Confirm Retry" })).toBeDisabled();
  await expect.poll(() => mock.calls.filter(c => c.method === "POST")).toEqual([
    { method: "POST", path: "/api/platform-email/deliveries/101/retry", body: { confirm: true } },
  ]);
  await expect.poll(() => !!mock.releaseAction).toBe(true);
  mock.releaseAction!();
  await expect(dialog).not.toBeVisible();
  await expect(row(page).getByRole("cell").nth(2)).toContainText("Scheduled");
  await expect(page.getByRole("button", { name: "Retry Delivery 101", exact: true })).toBeDisabled();
  await expect(page.getByText("Retry Queued", { exact: true })).toBeVisible();
  expect(mock.calls.filter(c => c.method === "POST")).toHaveLength(1);
});

for (const reason of [
  "Provider has already accepted this delivery",
  "Delivery acceptance is unresolved",
  "The 23-hour safety window has expired",
  "Cancellation has been requested",
]) {
  test(`blocked retry explains: ${reason}`, async ({ page, mock }) => {
    mock.pages.first.deliveries = [delivery({ retryAllowed: false, retryBlockedReason: reason })];
    await openReview(page);
    const button = page.getByRole("button", { name: "Retry Delivery 101", exact: true });
    await expect(button).toBeDisabled();
    await button.locator("..").focus();
    await expect(page.getByRole("tooltip")).toHaveText(reason);
    await page.keyboard.press("Enter");
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(mock.calls.filter(c => c.method === "POST")).toEqual([]);
  });
}

for (const [outcome, message] of [
  ["sent", "Delivery status updated from provider."],
  ["no_provider_id", "No provider ID found for this delivery."],
  ["provider_unavailable", "Provider lookup is currently unavailable."],
] as const) {
  test(`reconcile displays ${outcome} and updated audit`, async ({ page, mock }) => {
    mock.actionResult = delivery({
      reconciliation: outcome, reconciledAt: timestamp,
      status: outcome === "sent" ? "sent" : "failed",
      retryAllowed: false,
      audit: [{ action: "reconcile", outcome: `result:${outcome}`, confirmed: false, createdAt: timestamp }],
    });
    await openReview(page);
    mock.delayAction = true;
    const button = page.getByRole("button", { name: "Reconcile Delivery 101", exact: true });
    await button.click();
    await expect(button).toBeDisabled();
    await expect.poll(() => !!mock.releaseAction).toBe(true);
    mock.releaseAction!();
    await expect(row(page).getByRole("cell").nth(4)).toContainText(outcome === "sent" ? "Sent" : outcome.replaceAll("_", " "));
    await expect(page.getByText(message, { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "View Audit Log for Delivery 101" }).click();
    await expect(page.getByRole("dialog")).toContainText(`result:${outcome}`);
    expect(mock.calls.filter(c => c.method === "POST")).toEqual([
      { method: "POST", path: "/api/platform-email/deliveries/101/reconcile", body: {} },
    ]);
  });
}

for (const action of ["retry", "reconcile"] as const) {
  test(`failed ${action} refreshes audit from server`, async ({ page, mock }) => {
    mock.actionStatus = 409;
    mock.afterAction = () => {
      mock.pages.first.deliveries = [delivery({
        audit: [{ action, outcome: "blocked_by_server_safety_check", confirmed: action === "retry", createdAt: timestamp }],
      })];
    };
    await openReview(page);
    const reads = () => mock.calls.filter(c => c.method === "GET" && c.path === "/api/platform-email/deliveries").length;
    const before = reads();
    await page.getByRole("button", { name: `${action === "retry" ? "Retry" : "Reconcile"} Delivery 101`, exact: true }).click();
    if (action === "retry") await page.getByRole("button", { name: "Confirm Retry", exact: true }).click();
    await expect(page.getByText(mock.actionError, { exact: true })).toBeVisible();
    await expect.poll(reads).toBeGreaterThan(before);
    if (action === "retry") {
      await expect(page.getByRole("dialog", { name: "Confirm Safe Retry" })).toBeVisible();
      await page.getByRole("button", { name: "Cancel", exact: true }).click();
    }
    await page.getByRole("button", { name: "View Audit Log for Delivery 101" }).click();
    await expect(page.getByRole("dialog")).toContainText("blocked_by_server_safety_check");
    expect(mock.calls.filter(c => c.method === "POST")).toHaveLength(1);
  });
}

test("cursor pagination moves forward and back without mixing rows", async ({ page, mock }) => {
  mock.pages.first.nextCursor = 101;
  mock.pages["101"] = { deliveries: [delivery({ id: 80 })], nextCursor: 80 };
  mock.pages["80"] = { deliveries: [delivery({ id: 60 })], nextCursor: null };
  await openReview(page);
  await expect(page.getByRole("button", { name: "Previous", exact: true })).toBeDisabled();
  for (const id of [80, 60]) {
    await page.getByRole("button", { name: "Next", exact: true }).click();
    await expect(row(page, id)).toBeVisible();
    await expect(row(page, 101)).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();
  for (const id of [80, 101]) {
    await page.getByRole("button", { name: "Previous", exact: true }).click();
    await expect(row(page, id)).toBeVisible();
    await expect(row(page, 60)).toHaveCount(0);
  }
  await expect(page.getByRole("button", { name: "Previous", exact: true })).toBeDisabled();
  expect(mock.calls.filter(c => c.path.includes("/deliveries")).map(c => c.path)).toEqual([
    "/api/platform-email/deliveries", "/api/platform-email/deliveries?before=101",
    "/api/platform-email/deliveries?before=80",
  ]);
});

test("older cursor pages stay stable when focus refreshes after the page is stale", async ({ page, mock }) => {
  mock.pages.first.nextCursor = 101;
  mock.pages["101"] = { deliveries: [delivery({ id: 80 })], nextCursor: 80 };
  mock.pages["80"] = { deliveries: [delivery({ id: 60 })], nextCursor: null };
  await openReview(page);

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(row(page, 80)).toBeVisible();

  // Cursor pages are intentionally snapshots while open. Even after the
  // query is stale, a focus refresh must not replace page 101's rows or
  // nextCursor; otherwise a deletion can skip rows in the existing history.
  await page.waitForTimeout(15_500);
  mock.pages["101"] = { deliveries: [delivery({ id: 79 })], nextCursor: 70 };
  const readsBeforeFocus = mock.calls.filter(c => c.method === "GET" && c.path.includes("before=101")).length;
  await page.evaluate(() => window.dispatchEvent(new Event("focus")));
  await page.waitForTimeout(250);
  expect(mock.calls.filter(c => c.method === "GET" && c.path.includes("before=101")).length)
    .toBe(readsBeforeFocus);
  await expect(row(page, 80)).toBeVisible();
  await expect(row(page, 79)).toHaveCount(0);

  // The cached cursor chain remains navigable in both directions.
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(row(page, 60)).toBeVisible();
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(row(page, 80)).toBeVisible();
  await page.getByRole("button", { name: "Previous", exact: true }).click();
  await expect(row(page, 101)).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous", exact: true })).toBeDisabled();
});

test("empty later cursor page keeps Previous available", async ({ page, mock }) => {
  mock.pages.first.nextCursor = 101;
  mock.pages["101"] = { deliveries: [], nextCursor: null };
  await openReview(page);

  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByText("No deliveries found", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Next", exact: true })).toBeDisabled();

  const previous = page.getByRole("button", { name: "Previous", exact: true });
  await expect(previous).toBeEnabled();
  await previous.click();
  await expect(row(page, 101)).toBeVisible();
  await expect(previous).toBeDisabled();
});

for (const status of [200, 403]) {
  test(`non-admin access denied (${status}) without loading delivery data`, async ({ page, mock }) => {
    mock.allowed = false;
    mock.accessStatus = status;
    await page.goto("/");
    await expect(page.getByRole("heading", { name: "Access Denied" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Delivery Review" })).toHaveCount(0);
    await expect(page.getByRole("table")).toHaveCount(0);
    expect(mock.calls.map(c => c.path)).toEqual(["/api/platform-email/access"]);
  });
}

test("deliveries forbidden response exposes no actions or records", async ({ page, mock }) => {
  mock.listStatus = 403;
  await page.goto("/");
  await page.getByRole("tab", { name: "Delivery Review" }).click();
  await expect(page.getByText("Failed to Load Deliveries")).toBeVisible();
  await expect(page.getByText("Platform admin access required")).toBeVisible();
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByRole("button", { name: /Retry Delivery|Reconcile Delivery/ })).toHaveCount(0);
  expect(mock.calls.filter(c => c.method === "POST")).toEqual([]);
});