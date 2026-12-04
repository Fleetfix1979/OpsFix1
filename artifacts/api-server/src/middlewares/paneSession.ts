import type { Request, Response, NextFunction } from "express";
import {
  readPaneToken,
  resolvePaneSession,
  type PaneIdentity,
} from "../lib/paneSession";

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      paneSession?: PaneIdentity;
    }
  }
}

type PaneSessionDependencies = {
  resolve: (token: string) => Promise<PaneIdentity | null>;
};

export function createPaneSessionMiddleware(deps: PaneSessionDependencies) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    const token = readPaneToken(req.headers.cookie);
    if (!token) {
      next();
      return;
    }
    try {
      const identity = await deps.resolve(token);
      if (identity) req.paneSession = identity;
    } catch (err) {
      // A pane lookup failure must never take down requests that Clerk can
      // still authenticate — log and fall through to the normal lanes.
      req.log?.warn({ err }, "Pane session lookup failed");
    }
    next();
  };
}

/**
 * Attaches `req.paneSession` when the request carries a valid pane cookie.
 * Never rejects: an absent, expired or revoked cookie simply leaves the
 * request to the existing Clerk lanes, exactly as before.
 */
export const paneSessionAuth = createPaneSessionMiddleware({
  resolve: resolvePaneSession,
});
