import { test, expect, delivery, timestamp } from "./fixtures";

test("alert snapshot opens old jobs, paginates, survives acknowledgement and clears without resending", async ({ page, mock }) => {
  let acknowledged = false;
  const reads: string[] = [];
  const writes: string[] = [];
  await page.route("**/api/platform-email/delivery-alerts**", async route => {
    if (route.request().method() === "POST") {
      writes.push(route.request().url());
      expect(route.request().postDataJSON()).toEqual({ jobIds: [7, 2] });
      acknowledged = true;
    }
    await route.fulfill({ json: acknowledged
      ? { count: 0, jobIds: [], oldestAt: null }
      : { count: 2, jobIds: [7, 2], oldestAt: timestamp } });
  });
  await page.route("**/api/platform-email/deliveries?*", async route => {
    const url = new URL(route.request().url());
    reads.push(url.search);
    const focused = url.searchParams.get("jobIds") === "7,2";
    const next = url.searchParams.has("before");
    await route.fulfill({ json: focused
      ? { deliveries: [delivery({ id: next ? 2 : 7 })], nextCursor: next ? null : 7 }
      : { deliveries: [delivery()], nextCursor: null } });
  });
  await page.goto("/");
  await page.getByRole("tab", { name: "Delivery Review" }).click();
  await page.getByRole("button", { name: "Review 2 alerted deliveries" }).click();
  await expect(page.getByRole("button", { name: "Retry Delivery 7", exact: true })).toBeVisible();
  expect(writes).toEqual([]);
  expect(mock.calls.filter(c => c.method === "POST")).toEqual([]);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect(page.getByRole("button", { name: "Retry Delivery 2", exact: true })).toBeVisible();
  expect(reads.some(q => q.includes("before=7") && q.includes("jobIds=7%2C2"))).toBe(true);
  await page.getByRole("button", { name: "Acknowledge 2 shown" }).click();
  await expect(page.getByText("No unacknowledged delivery alerts.", { exact: false })).toBeVisible();
  await expect(page.getByRole("button", { name: "Retry Delivery 2", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Show all deliveries", exact: true }).click();
  await expect(page.getByRole("button", { name: "Retry Delivery 101", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Previous", exact: true })).toBeDisabled();
  expect(writes).toHaveLength(1);
  expect(mock.calls.filter(c => c.method === "POST")).toEqual([]);
});