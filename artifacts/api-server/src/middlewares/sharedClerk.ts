import { clerkMiddleware, createClerkClient, getAuth } from "@clerk/express";
import type { Request, RequestHandler } from "express";

const SHARED_HOST = "opsfix.thefixhq.co";
const REPLIT_ORIGIN_HOST = "opsfix.replit.app";

type HostRequest = { headers: Request["headers"]; hostname?: string };
type SharedClerk = { appHost: string; frontendApi: string; client: ReturnType<typeof createClerkClient> };

declare global {
  namespace Express {
    interface Request {
      sharedClerk?: SharedClerk;
    }
  }
}

function first(value: string | string[] | undefined) {
  return (Array.isArray(value) ? value[0] : value)?.split(",")[0]?.trim();
}

function normalizeHost(value: string | undefined) {
  return value?.trim().toLowerCase().replace(/:\d+$/, "").replace(/\.$/, "") ?? "";
}

export function requestHostname(req: HostRequest): string {
  return normalizeHost(first(req.headers["x-forwarded-host"]) || first(req.headers.host) || req.hostname);
}

export function sharedRequestHost(req: HostRequest): string | undefined {
  const effective = requestHostname(req);
  if (effective === SHARED_HOST) return effective;
  if (effective !== REPLIT_ORIGIN_HOST || normalizeHost(first(req.headers.host)) !== REPLIT_ORIGIN_HOST ||
    req.headers["sec-fetch-site"] !== "same-origin") return;

  const origin = req.headers.origin;
  const referer = req.headers.referer;
  const expected = `https://${SHARED_HOST}`;
  if ((!origin && !referer) || (origin !== undefined && origin !== expected)) return;
  if (referer !== undefined) {
    if (typeof referer !== "string") return;
    try {
      const url = new URL(referer);
      if (url.origin !== expected || url.username || url.password) return;
    } catch {
      return;
    }
  }
  return SHARED_HOST;
}

type SharedEnv = {
  CLERK_SHARED_APP_HOST?: string;
  CLERK_SHARED_FRONTEND_API?: string;
  CLERK_SHARED_PUBLISHABLE_KEY?: string;
  CLERK_SHARED_SECRET_KEY?: string;
};

export function readSharedClerkConfig(appHost: string, env: SharedEnv) {
  const { CLERK_SHARED_APP_HOST, CLERK_SHARED_FRONTEND_API: frontendApi,
    CLERK_SHARED_PUBLISHABLE_KEY: publishableKey, CLERK_SHARED_SECRET_KEY: secretKey } = env;
  if (CLERK_SHARED_APP_HOST !== appHost || appHost !== SHARED_HOST ||
    frontendApi !== "clerk.auth.thefixhq.co" || !secretKey?.trim() || !publishableKey) return;
  const encoded = /^pk_live_([A-Za-z0-9+/_-]+={0,2})$/.exec(publishableKey)?.[1];
  if (!encoded || Buffer.from(encoded, "base64").toString("utf8") !== `${frontendApi}$`) return;
  return { appHost, frontendApi, publishableKey, secretKey };
}

const SAFE_AUTH_REASONS = new Set([
  "session-token-and-uat-missing", "session-token-missing", "session-token-expired",
  "token-expired", "token-invalid-signature", "token-invalid-authorized-parties",
  "jwk-kid-mismatch", "jwk-remote-failed-to-load", "shared-issuer-mismatch",
]);

export function selectClerkMiddleware(
  legacy: RequestHandler,
  env: SharedEnv = process.env,
): RequestHandler {
  return (req, res, next) => {
    const appHost = sharedRequestHost(req);
    if (!appHost) {
      legacy(req, res, next);
      return;
    }
    const config = readSharedClerkConfig(appHost, env);
    if (!config) {
      req.log?.warn({ appHost, clerkInstance: "shared" }, "clerk_runtime_configuration_error");
      res.status(503).set("Cache-Control", "no-store").json({ error: "Shared sign-in is not configured." });
      return;
    }

    res.once("finish", () => {
      if (res.statusCode !== 401) return;
      const reason = res.getHeader("x-clerk-auth-reason");
      req.log?.warn({
        appHost, clerkInstance: "shared",
        authReason: typeof reason === "string" && SAFE_AUTH_REASONS.has(reason) ? reason : "unknown",
      }, "shared_clerk_request_unauthorized");
    });
    req.headers["x-forwarded-host"] = appHost;
    req.headers["x-forwarded-proto"] = "https";
    const apiUrl = "https://api.clerk.com";
    const apiVersion = "v1";
    const client = createClerkClient({ publishableKey: config.publishableKey, secretKey: config.secretKey, apiUrl, apiVersion });
    req.sharedClerk = { appHost, frontendApi: config.frontendApi, client };
    // Let Clerk resolve the session and handshake, including its Backend API
    // JWKS fetch with the selected secret. Never invoke the legacy middleware.
    clerkMiddleware({
      clerkClient: client, publishableKey: config.publishableKey, secretKey: config.secretKey,
      apiUrl, apiVersion, authorizedParties: [`https://${appHost}`], isSatellite: false, proxyUrl: "",
    })(req, res, (error?: unknown) => {
      if (error) {
        res.status(503).set("Cache-Control", "no-store").json({ error: "Shared sign-in is temporarily unavailable." });
        return;
      }
      const auth = getAuth(req);
      // The SDK verifies signatures; independently pin the issuer of its
      // verified session so another instance cannot cross the auth lanes.
      if (auth.userId && auth.sessionClaims?.iss !== `https://${config.frontendApi}`) {
        res.status(401).set("x-clerk-auth-reason", "shared-issuer-mismatch").json({ error: "Unauthorized" });
        return;
      }
      next();
    });
  };
}
