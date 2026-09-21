import { test, expect, type Page } from "@playwright/test";

const root = "/api/team/email-onboarding/templates";
const revision = (id: number) => ({
  id, step: "welcome", action: "save", actorName: "Test owner",
  createdAt: new Date(Date.UTC(2026, 0, 1, 0, id)).toISOString(),
  subject: `Subject ${id}`, body: `Full copy ${id}`, isCustom: true,
});
const template = (id: number, subject = `Subject ${id}`) => ({
  step: "welcome", revision: id, subject, body: `Full copy ${id}`,
  isCustom: true, updatedAt: "2026-01-01T00:00:00Z",
});

async function setup(page: Page) {
  const state = {
    ids: Array.from({ length: 60 }, (_, i) => 60 - i),
    current: template(60),
    failOlder: false, failDetail: false,
    writes: [] as { path: string; data: unknown }[],
    cursors: [] as string[],
    unexpected: [] as string[],
  };
  await page.route("**/*", async route => {
    const url = new URL(route.request().url());
    if (url.origin === "http://127.0.0.1:4179" && !url.pathname.startsWith("/api/")) {
      return route.continue();
    }
    const path = url.pathname;
    if (path === root && route.request().method() === "GET") {
      return route.fulfill({ json: { templates: [state.current] } });
    }
    if (path === `${root}/welcome/revisions`) {
      const cursor = url.searchParams.get("cursor");
      state.cursors.push(cursor ?? "first");
      expect(url.searchParams.get("limit")).toBe("25");
      if (cursor && state.failOlder) return route.fulfill({ status: 503, json: { error: "Unavailable" } });
      const ids = state.ids.filter(id => !cursor || id < Number(cursor)).slice(0, 25);
      return route.fulfill({ json: {
        revisions: ids.map(id => { const { body, ...summary } = revision(id); return summary; }),
        nextCursor: ids.at(-1)! > 1 ? String(ids.at(-1)) : null,
      } });
    }
    const match = path.match(/\/welcome\/revisions\/(\d+)(\/restore)?$/);
    if (match && !match[2]) {
      if (state.failDetail) return route.fulfill({ status: 503, json: { error: "Unavailable" } });
      return route.fulfill({ json: revision(Number(match[1])) });
    }
    if (path === `${root}/welcome` || match?.[2]) {
      const data = route.request().postDataJSON();
      state.writes.push({ path, data });
      const id = state.ids[0] + 1;
      state.ids.unshift(id);
      state.current = template(id, match ? `Subject ${match[1]}` : data.subject);
      return route.fulfill({ json: state.current });
    }
    state.unexpected.push(`${route.request().method()} ${url}`);
    return route.abort();
  });
  return state;
}

const rows = (page: Page) => page.locator("section button").filter({ hasText: /Test owner/ });
const choose = (page: Page, id: number) => rows(page).filter({ hasText: new RegExp(`Subject ${id}$`) }).click();
async function open(page: Page, path = "/revisions") {
  await page.goto(path);
  await page.getByRole("button", { name: "View revision history" }).click();
  await expect(rows(page)).toHaveCount(25);
}
async function ordered(page: Page, ids: number[]) {
  await expect(rows(page).locator("span:last-child")).toHaveText(ids.map(id => `Subject ${id}`));
}

test("three pages remain newest-first and duplicate-free after save and confirmed restore", async ({ page }) => {
  const state = await setup(page);
  await open(page);
  await page.getByRole("button", { name: "Load older revisions", exact: true }).click();
  await expect(rows(page)).toHaveCount(50);
  await page.getByRole("button", { name: "Load older revisions", exact: true }).click();
  await ordered(page, state.ids);
  expect(state.cursors.slice(0, 3)).toEqual(["first", "36", "11"]);
  await page.getByLabel("Subject", { exact: true }).fill("Edited subject");
  await page.getByRole("button", { name: "Save changes", exact: true }).click();
  await expect.poll(() => state.writes.length).toBe(1);
  await ordered(page, state.ids);
  expect(state.writes[0].data).toMatchObject({ subject: "Edited subject", expectedRevision: 60 });
  await choose(page, 10);
  await expect(page.getByText("Full copy 10", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Restore this revision" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  expect(state.writes).toHaveLength(1);
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  expect(state.writes).toHaveLength(1);
  await page.getByRole("button", { name: "Restore this revision" }).click();
  await page.getByRole("button", { name: "Confirm restore" }).click();
  await expect.poll(() => state.writes.length).toBe(2);
  await ordered(page, state.ids);
  expect(state.writes[1]).toEqual({ path: `${root}/welcome/revisions/10/restore`, data: { expectedRevision: 61 } });
  await expect(page.getByLabel("Subject", { exact: true })).toHaveValue("Subject 10");
  await expect(page.getByRole("heading", { name: "Revision #10", exact: true })).toHaveCount(0);
  expect(state.unexpected).toEqual([]);
});

test("late detail response cannot replace or restore a newer selection", async ({ page }) => {
  const state = await setup(page);
  let release!: () => void;
  const gate = new Promise<void>(resolve => { release = resolve; });
  let started!: () => void;
  const requested = new Promise<void>(resolve => { started = resolve; });
  let finished!: () => void;
  const delivered = new Promise<void>(resolve => { finished = resolve; });
  await page.route(`**${root}/welcome/revisions/60`, async route => {
    started();
    await gate;
    await route.fulfill({ json: revision(60) });
    finished();
  });
  await open(page);
  await choose(page, 60);
  await requested;
  await expect(page.getByText("Loading revision…", { exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Restore this revision" })).toHaveCount(0);
  await choose(page, 59);
  await expect(page.getByText("Full copy 59", { exact: true })).toBeVisible();
  release();
  // The hook may abort the old fetch. Wait for the delayed handler, not a
  // browser response event that an aborted request will never emit.
  await delivered;
  await expect(page.getByRole("heading", { name: "Revision #59", exact: true })).toBeVisible();
  await expect(page.locator("section pre").filter({ hasText: "Full copy 60" })).toHaveCount(0);
  await page.getByRole("button", { name: "Restore this revision" }).click();
  expect(state.writes).toEqual([]);
  await page.getByRole("button", { name: "Confirm restore" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(state.writes).toEqual([{ path: `${root}/welcome/revisions/59/restore`, data: { expectedRevision: 60 } }]);
  expect(state.unexpected).toEqual([]);
});

test("older-page and detail failures keep loaded history and retry the failed request", async ({ page }) => {
  const state = await setup(page);
  await open(page);
  await choose(page, 60);
  await expect(page.locator("section pre")).toHaveText("Full copy 60");
  state.failOlder = true;
  await page.getByRole("button", { name: "Load older revisions", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("Could not load older revisions");
  await ordered(page, state.ids.slice(0, 25));
  await expect(page.locator("section pre")).toHaveText("Full copy 60");
  state.failOlder = false;
  await page.getByRole("button", { name: "Try loading older revisions again" }).click();
  await ordered(page, state.ids.slice(0, 50));
  expect(state.cursors).toEqual(["first", "36", "36"]);
  state.failDetail = true;
  await choose(page, 20);
  await expect(page.getByRole("alert")).toContainText("Could not load this revision");
  await expect(page.locator("section pre")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Restore this revision" })).toHaveCount(0);
  await ordered(page, state.ids.slice(0, 50));
  state.failDetail = false;
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await expect(page.getByText("Full copy 20", { exact: true })).toBeVisible();
  await ordered(page, state.ids.slice(0, 50));
  expect(state.writes).toEqual([]);
  expect(state.unexpected).toEqual([]);
});

test("confirmation retains its original expected revision when parent state changes", async ({ page }) => {
  const state = await setup(page);
  await open(page, "/revision-baseline");
  await choose(page, 59);
  await page.getByRole("button", { name: "Restore this revision" }).click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.evaluate(() => window.dispatchEvent(new Event("new-template-baseline")));
  await expect(page.getByText("Parent baseline: 99")).toBeVisible();
  expect(state.writes).toEqual([]);
  await page.getByRole("button", { name: "Confirm restore" }).click();
  await expect(page.getByRole("alertdialog")).toHaveCount(0);
  expect(state.writes).toEqual([{ path: `${root}/welcome/revisions/59/restore`, data: { expectedRevision: 60 } }]);
  expect(state.unexpected).toEqual([]);
});