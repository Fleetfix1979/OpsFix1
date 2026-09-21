import { test as base, expect } from "@playwright/test";
import type { Delivery } from "../../src/hooks/use-platform-email";

export const timestamp = "2026-09-20T12:00:00.000Z";
export function delivery(patch: Partial<Delivery> = {}): Delivery {
  return {
    id: 101, recipientId: 1, kind: "announcement", announcementId: 7,
    status: "failed", scheduledAt: timestamp, attempts: 1, firstAttempt: timestamp,
    cancelIntent: false, hasProviderId: false, failureCategory: "provider_rejected",
    reconciliation: "not_checked", reconciledAt: null, acceptance: "not_accepted",
    retryAllowed: true, retryBlockedReason: null, audit: [], ...patch,
  };
}

type Call = { method: string; path: string; body: unknown };
export type Mock = {
  allowed: boolean;
  accessStatus: number;
  listStatus: number;
  pages: Record<string, { deliveries: Delivery[]; nextCursor: number | null }>;
  calls: Call[];
  unexpected: string[];
  actionStatus: number;
  actionResult: Delivery;
  actionError: string;
  delayAction: boolean;
  releaseAction?: () => void;
  afterAction?: () => void;
};

export const test = base.extend<{ mock: Mock }>({
  mock: [async ({ context }, use) => {
    const mock: Mock = {
      allowed: true, accessStatus: 200, listStatus: 200,
      pages: { first: { deliveries: [delivery()], nextCursor: null } },
      calls: [], unexpected: [], actionStatus: 200,
      actionResult: delivery({ status: "scheduled", retryAllowed: false }),
      actionError: "Safety check rejected this action", delayAction: false,
    };
    // Fail closed: no API request or external request can reach any real service.
    await context.route("**/*", async (route) => {
      const req = route.request();
      const url = new URL(req.url());
      if (url.origin !== "http://127.0.0.1:4179") {
        mock.unexpected.push(req.url());
        return route.abort();
      }
      if (!url.pathname.startsWith("/api/")) return route.continue();
      mock.calls.push({ method: req.method(), path: url.pathname + url.search,
        body: req.postData() ? req.postDataJSON() : null });
      const json = (body: unknown, status = 200) =>
        route.fulfill({ status, contentType: "application/json", body: JSON.stringify(body) });
      if (req.method() === "GET" && url.pathname === "/api/platform-email/access")
        return json({ allowed: mock.allowed }, mock.accessStatus);
      if (req.method() === "GET" && url.pathname === "/api/platform-email")
        return json({
          settings: { weeklyEnabled: false, weekday: 1, hour: 9, timeZone: "UTC",
            deliveryReady: false, deliveryProblem: "Mock-only browser test" },
          tips: [], announcements: [], audienceCount: 0,
          counts: { scheduled: 0, sent: 0, failed: 1, cancelPending: 0 },
        });
      if (req.method() === "GET" && url.pathname === "/api/platform-email/delivery-alerts")
        return json({ count: 0, jobIds: [], oldestAt: null });
      if (req.method() === "GET" && url.pathname === "/api/platform-email/deliveries")
        return json(mock.listStatus === 200
          ? mock.pages[url.searchParams.get("before") || "first"]
          : { error: "Platform admin access required" }, mock.listStatus);
      if (req.method() === "POST" && /^\/api\/platform-email\/deliveries\/\d+\/(retry|reconcile)$/.test(url.pathname)) {
        if (mock.delayAction) await new Promise<void>((resolve) => { mock.releaseAction = resolve; });
        mock.afterAction?.();
        return json(mock.actionStatus === 200 ? { delivery: mock.actionResult }
          : { error: mock.actionError }, mock.actionStatus);
      }
      mock.unexpected.push(`${req.method()} ${url.pathname}`);
      return json({ error: "Unmocked request blocked" }, 500);
    });
    await use(mock);
    expect(mock.unexpected, "All network traffic must be explicitly mocked").toEqual([]);
  }, { auto: true }],
});
export { expect };