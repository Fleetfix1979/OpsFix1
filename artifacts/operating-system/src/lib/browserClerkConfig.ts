const SHARED_HOST = "opsfix.thefixhq.co";
const CLERK_JS_VERSION = "6.46.2";

type BrowserClerkEnv = {
  VITE_CLERK_SHARED_APP_HOST?: string;
  VITE_CLERK_SHARED_PUBLISHABLE_KEY?: string;
  VITE_CLERK_SHARED_FRONTEND_API?: string;
};

export function isSharedClerkHost(hostname: string, appHost: string | undefined): boolean {
  return hostname.toLowerCase().replace(/\.$/, "") === SHARED_HOST && appHost === SHARED_HOST;
}

export function resolveBrowserClerkConfig(hostname: string, env: BrowserClerkEnv):
  { lane: "legacy"; clerkJSVersion: string } | { lane: "unavailable" } |
  { lane: "shared"; publishableKey: string; clerkJSVersion: string } {
  if (hostname.toLowerCase().replace(/\.$/, "") !== SHARED_HOST) {
    return { lane: "legacy", clerkJSVersion: CLERK_JS_VERSION };
  }
  const { VITE_CLERK_SHARED_APP_HOST: appHost, VITE_CLERK_SHARED_PUBLISHABLE_KEY: publishableKey,
    VITE_CLERK_SHARED_FRONTEND_API: frontendApi } = env;
  if (!isSharedClerkHost(hostname, appHost) || frontendApi !== "clerk.auth.thefixhq.co" || !publishableKey) {
    return { lane: "unavailable" };
  }
  const encoded = /^pk_live_([A-Za-z0-9+/_-]+={0,2})$/.exec(publishableKey)?.[1];
  try {
    if (encoded && atob(encoded.replace(/-/g, "+").replace(/_/g, "/")) === `${frontendApi}$`) {
      return { lane: "shared", publishableKey, clerkJSVersion: CLERK_JS_VERSION };
    }
  } catch {
    // Treat malformed keys as unavailable instead of selecting legacy auth.
  }
  return { lane: "unavailable" };
}
