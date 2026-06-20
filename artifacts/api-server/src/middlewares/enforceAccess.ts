import type { Request, Response, NextFunction } from "express";
import { getOrg } from "./tenancy";
import { isGated } from "../lib/billing";

/**
 * Blocks access to the main application for self-serve organizations whose
 * trial has expired or whose subscription has lapsed. Free-domain orgs and
 * orgs with active/past_due subscriptions pass through. Must run AFTER
 * `requireAuthAndOrg` (and after routes that should remain reachable while
 * gated, such as `/me` and `/billing/*`).
 */
export function enforceAccess(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const ctx = getOrg(req);
  if (isGated(ctx.organization)) {
    res.status(402).json({
      error: "Subscription required",
      accessStatus: ctx.organization.accessStatus,
    });
    return;
  }
  next();
}
