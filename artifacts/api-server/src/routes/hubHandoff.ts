import { clerkClient, getAuth } from "@clerk/express";
import { RedeemHubHandoffBody, RedeemHubHandoffResponse } from "@workspace/api-zod";
import { Router, type IRouter } from "express";
import { getClerkProxyHost } from "../middlewares/clerkProxyMiddleware";
import { findSharedMember, SHARED_MEMBER_REQUIRED } from "../lib/sharedClerkIdentity";
import {
  clearedPaneSessionCookie,
  createPaneSession,
  paneSessionCookie,
  readPaneToken,
  revokePaneSession,
  type PaneIdentity,
} from "../lib/paneSession";

const HUB_REDEEM_URL = "https://thefixhq.co/api/hub/handoff/redeem";
const MODULE_KEY = "opsfix";

type HandoffDependencies = {
  bearer: () => string | undefined;
  fetch: typeof fetch;
  clerk: Pick<typeof clerkClient, "users" | "signInTokens">;
  activeUserId: (req: Parameters<typeof getAuth>[0]) => string | null;
  issuePaneSession: (identity: PaneIdentity) => Promise<string>;
  revokePaneSession: (token: string) => Promise<void>;
};

function hubIdentity(body: unknown): string | null {
  if (!body || typeof body !== "object") return null;
  const result = body as Record<string, unknown>;
  if (result.ok !== true || !["shop_code", "shop_id", "role"].every(key =>
    typeof result[key] === "string" && result[key].trim())) return null;
  const email = typeof result.email === "string" ? result.email.trim().toLowerCase() : "";
  return email.length <= 254 && /^[^\s@]+@[^\s@]+$/.test(email) ? email : null;
}

export function createHubHandoffRouter(deps: HandoffDependencies): IRouter {
  const router: IRouter = Router();
  router.post("/hub-handoff/redeem", async (req, res): Promise<void> => {
    res.setHeader("Cache-Control", "no-store");
    const reject = (status = 400) => { res.status(status).json({ error: "Handoff rejected" }); };
    const origin = req.get("origin");
    const site = req.get("sec-fetch-site");
    if (!req.is("application/json") || (site && site !== "same-origin") ||
      (origin && origin !== `https://${getClerkProxyHost(req)}`)) {
      reject();
      return;
    }
    const body = RedeemHubHandoffBody.safeParse(req.body);
    if (!body.success || typeof req.body?.token !== "string" || !body.data.token.trim()) {
      reject();
      return;
    }
    const bearer = deps.bearer()?.trim();
    if (!bearer) {
      req.log?.warn("FixHQ handoff unavailable: server credential not configured");
      reject(503);
      return;
    }

    // Safe step diagnostics: `step` names the stage currently in flight so
    // the catch below can say WHERE an exchange died. Step names only —
    // never bodies, headers, emails, tokens, or error text.
    let step = "hub_fetch";
    try {
      const response = await deps.fetch(HUB_REDEEM_URL, {
        method: "POST",
        headers: { Authorization: `Bearer ${bearer}`, "Content-Type": "application/json" },
        body: JSON.stringify({ token: body.data.token, module_key: MODULE_KEY }),
        redirect: "error",
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) {
        // Status only — the Hub response body is never logged.
        req.log?.warn(
          { event: "handoff_hub_not_ok", hubStatus: response.status },
          "FixHQ handoff rejected: Hub response not OK",
        );
        reject();
        return;
      }
      step = "hub_parse";
      const email = hubIdentity(await response.json());
      if (!email) {
        reject();
        return;
      }

      // Only the Hub's verified response supplies identity. An exact verified
      // primary email avoids minting a ticket for a different Clerk account.
      // Shop and role data from the Hub never grant OpsFix membership or roles.
      const sharedClerk = req.sharedClerk;
      step = "shared_member";
      if (sharedClerk && !await findSharedMember(email)) {
        res.status(400).json({ error: SHARED_MEMBER_REQUIRED });
        return;
      }
      const clerk = sharedClerk?.client ?? deps.clerk;
      step = "clerk_lookup";
      const users = await clerk.users.getUserList({ emailAddress: [email], limit: 2 });
      if (users.data.length !== 1 || users.totalCount !== 1) {
        // Counts only — never the looked-up email.
        req.log?.warn(
          { event: "handoff_clerk_lookup", userCount: users.data.length, totalCount: users.totalCount },
          "FixHQ handoff rejected: Clerk lookup did not return exactly one user",
        );
      }
      const user = users.data.length === 1 && users.totalCount === 1 ? users.data[0] : undefined;
      const primary = user?.emailAddresses.find(address => address.id === user.primaryEmailAddressId);
      if (!user || user.banned || user.locked || primary?.verification?.status !== "verified" ||
        primary.emailAddress.toLowerCase() !== email) {
        reject();
        return;
      }
      const current = deps.activeUserId(req);
      if (current && current !== user.id && !req.paneSession) {
        // Do not replace or silently enter an unrelated standalone session.
        // A request that already carries a valid pane session is not
        // standalone, though: the pane identity is the Hub's, and a stray
        // Clerk identity in the pane's partition must not kill it.
        reject();
        return;
      }
      // The pane session is the credential that survives in the Hub pane;
      // the Clerk ticket remains for the top-level / shared-host flows.
      // Mint it from the Hub-verified identity only, never from request data.
      step = "pane_session";
      const paneToken = await deps.issuePaneSession({ clerkUserId: user.id, email });
      res.append("Set-Cookie", paneSessionCookie(paneToken));
      step = "ticket_mint";
      const ticket = current === user.id || (current !== null && req.paneSession) ? null :
        (await clerk.signInTokens.createSignInToken({ userId: user.id, expiresInSeconds: sharedClerk ? 300 : 60 })).token;
      res.json(RedeemHubHandoffResponse.parse({ ticket }));
    } catch (error) {
      // SDK/network errors can contain request bodies and headers. Never log
      // the exception itself, its message, the upstream response, email,
      // handoff token, or ticket. Name, machine-readable code/status, and
      // the failing step only — Clerk SDK and pg errors carry safe
      // .name/.code values; anything that could embed a header dump or a
      // bearer stays out.
      const err = error as { code?: unknown; status?: unknown } | null | undefined;
      const code = err?.code ?? err?.status;
      req.log?.warn(
        {
          event: "handoff_redeem_threw",
          step,
          errName: error instanceof Error ? error.constructor.name : "NonErrorThrow",
          errCode: typeof code === "string" || typeof code === "number" ? code : undefined,
        },
        "FixHQ handoff exchange failed",
      );
      reject();
    }
  });

  // Sign-out from inside the pane: possession of the pane token is the
  // credential, so no other auth is required to end the session.
  router.post("/hub-handoff/revoke", async (req, res): Promise<void> => {
    res.setHeader("Cache-Control", "no-store");
    const token = readPaneToken(req.headers.cookie);
    if (token) {
      try {
        await deps.revokePaneSession(token);
      } catch {
        req.log?.warn("Pane session revoke failed");
      }
    }
    res.append("Set-Cookie", clearedPaneSessionCookie());
    res.status(204).end();
  });
  return router;
}

export default createHubHandoffRouter({
  bearer: () => process.env.GEORGE_API_TOKEN,
  fetch: (...args) => fetch(...args),
  clerk: clerkClient,
  activeUserId: req => getAuth(req).userId,
  issuePaneSession: identity => createPaneSession(identity),
  revokePaneSession: token => revokePaneSession(token),
});
