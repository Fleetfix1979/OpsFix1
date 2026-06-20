import type { Request, Response, NextFunction } from "express";
import { db, knowledgeIllustrationsTable } from "@workspace/db";
import { and, eq, gte, count } from "drizzle-orm";
import { getOrg } from "./tenancy";

const DEFAULT_DAILY_LIMIT_PER_ORG = 50;
const WINDOW_MS = 24 * 60 * 60 * 1000;

/**
 * Reads the per-organization daily illustration quota from the environment,
 * falling back to a sensible default. Image generation (OpenAI gpt-image-1)
 * is slow and relatively expensive, so this caps how many illustrations a
 * single organization can generate in a rolling 24-hour window.
 *
 * Configure via `ILLUSTRATE_DAILY_LIMIT_PER_ORG`. A value of `0` (or any
 * non-positive number) disables the quota entirely.
 */
export function getOrgDailyLimit(): number {
  const raw = process.env.ILLUSTRATE_DAILY_LIMIT_PER_ORG;
  if (raw === undefined || raw.trim() === "") {
    return DEFAULT_DAILY_LIMIT_PER_ORG;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return DEFAULT_DAILY_LIMIT_PER_ORG;
  }
  return Math.max(0, Math.floor(parsed));
}

/**
 * Express middleware that enforces a per-organization daily quota on
 * image-generation requests. Counts only successfully-stored illustrations
 * (rows in `knowledge_illustrations`) within the rolling window, so failed
 * generations do not consume quota. Must run AFTER `requireAuthAndOrg`.
 */
export async function enforceIllustrationQuota(
  req: Request,
  res: Response,
  next: NextFunction,
) {
  const limit = getOrgDailyLimit();
  if (limit <= 0) {
    next();
    return;
  }

  try {
    const { organizationId } = getOrg(req);
    const since = new Date(Date.now() - WINDOW_MS);

    const [row] = await db
      .select({ value: count() })
      .from(knowledgeIllustrationsTable)
      .where(
        and(
          eq(knowledgeIllustrationsTable.organizationId, organizationId),
          gte(knowledgeIllustrationsTable.createdAt, since),
        ),
      );

    const used = row?.value ?? 0;
    if (used >= limit) {
      res.status(429).json({
        error: `Your team has reached its daily limit of ${limit} generated pictures. Please try again tomorrow.`,
        limit,
        used,
        retryAfterMs: WINDOW_MS,
      });
      return;
    }

    next();
  } catch (err) {
    req.log?.error({ err }, "Illustration quota check failed");
    res
      .status(500)
      .json({ error: "Could not verify your picture quota. Try again." });
  }
}
