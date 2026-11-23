import { expect, test, type Page } from "@playwright/test";
import { getHubPaneLaunchTarget } from "../../src/lib/hubPaneLaunch";

const HUB_URL = "http://localhost:4179/apps/opsfix";

test("only legacy handoff frames from FixHQ move to the shared host before redeeming", () => {
  const launch = {
    framed: true,
    href: "https://opsfix.solutions/hub-handoff?unused=1#t=fixture%2Blaunch",
    referrer: "https://thefixhq.co/",
    handoffPath: "/hub-handoff",
  };
  const shared = "https://opsfix.thefixhq.co/hub-handoff#t=fixture%2Blaunch";
  expect(getHubPaneLaunchTarget(launch)).toBe(shared);
  expect(getHubPaneLaunchTarget({ ...launch, href: launch.href.replace("opsfix.solutions", "opsfix.replit.app") })).toBe(shared);
  expect(getHubPaneLaunchTarget({ ...launch, href: shared })).toBeNull();
  expect(getHubPaneLaunchTarget({ ...launch, framed: false })).toBeNull();
  expect(getHubPaneLaunchTarget({ ...launch, referrer: "" })).toBeNull();
  expect(getHubPaneLaunchTarget({ ...launch, referrer: "https://thefixhq.co.example.invalid" })).toBeNull();
  expect(getHubPaneLaunchTarget({ ...launch, href: "https://opsfix.solutions/" })).toBeNull();
  expect(getHubPaneLaunchTarget({ ...launch, href: "https://opsfix.solutions/hub-handoff?t=fixture" })).toBeNull();
});

async function openPane(page: Page, mode = "") {
  await page.goto(mode ? `${HUB_URL}?mode=${mode}` : HUB_URL);
  return page.frameLocator("iframe");
}

test("the pane waits for cookie-backed API access, refreshes once and loads content", async ({ page }) => {
  let exchanges = 0;
  let sessionChecks = 0;
  await page.route("**/api/hub-handoff/redeem", async route => {
    exchanges++;
    expect(route.request().postDataJSON()).toEqual({ token: "fixture-launch" });
    await route.fulfill({ json: { ticket: "fixture-ticket" } });
  });
  await page.route("**/api/me", async route => {
    sessionChecks++;
    expect(route.request().headers()["authorization"]).toBeUndefined();
    if (sessionChecks === 1) {
      await route.fulfill({ status: 401, json: { error: "Unauthorized" } });
      return;
    }
    expect(await route.request().frame().locator("html").getAttribute("data-cookie-refresh")).toBe("true");
    await route.fulfill({ json: { organization: { name: "Verified workspace fixture" } } });
  });

  const frame = await openPane(page);
  await expect(frame.getByRole("heading", { name: "Verified workspace fixture" })).toBeVisible();
  expect(exchanges).toBe(1);
  expect(sessionChecks).toBe(2);
  expect(page.url()).toBe(HUB_URL);
  const app = page.frames().find(frame => frame.url().startsWith("http://127.0.0.1:4179"))!;
  expect(new URL(app.url()).pathname).toBe("/");
  expect(new URL(app.url()).hash).toBe("");
});

for (const mode of ["clerk-stalls", "activation-stalls"]) {
  test(`${mode} stops loading and offers a safe return`, async ({ page }) => {
    await page.addInitScript(() => {
      const timeout = AbortSignal.timeout.bind(AbortSignal);
      AbortSignal.timeout = ms => timeout(ms === 40_000 ? 750 : ms);
    });
    let exchanges = 0;
    await page.route("**/api/hub-handoff/redeem", route => {
      exchanges++;
      return route.fulfill({ json: { ticket: "fixture-ticket" } });
    });
    const frame = await openPane(page, mode);
    await expect(frame.getByRole("alert")).toContainText("couldn’t finish signing in");
    await expect(frame.getByRole("link", { name: "Return to FixHQ OS" }))
      .toHaveAttribute("href", "https://thefixhq.co/dashboard");
    expect(exchanges).toBe(mode === "clerk-stalls" ? 0 : 1);
  });
}
