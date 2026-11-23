import { expect, test } from "@playwright/test";
import { resolveBrowserClerkConfig } from "../../src/lib/browserClerkConfig";

test("the shared browser host uses only the matching Clerk instance", () => {
  const frontendApi = "clerk.auth.thefixhq.co";
  const publishableKey = `pk_live_${Buffer.from(`${frontendApi}$`).toString("base64url")}`;
  const env = {
    VITE_CLERK_SHARED_APP_HOST: "opsfix.thefixhq.co",
    VITE_CLERK_SHARED_PUBLISHABLE_KEY: publishableKey,
    VITE_CLERK_SHARED_FRONTEND_API: frontendApi,
  };
  expect(resolveBrowserClerkConfig("opsfix.thefixhq.co", env)).toEqual({
    lane: "shared", publishableKey, clerkJSVersion: "6.46.2",
  });
  expect(resolveBrowserClerkConfig("opsfix.thefixhq.co", {})).toEqual({ lane: "unavailable" });
  expect(resolveBrowserClerkConfig("opsfix.thefixhq.co", {
    ...env, VITE_CLERK_SHARED_PUBLISHABLE_KEY: `pk_live_${Buffer.from("clerk.other.example$").toString("base64url")}`,
  })).toEqual({ lane: "unavailable" });
  for (const host of ["opsfix.solutions", "opsfix.replit.app", "opsfix.thefixhq.co.example.invalid"]) {
    expect(resolveBrowserClerkConfig(host, env)).toEqual({ lane: "legacy", clerkJSVersion: "6.46.2" });
  }
});
