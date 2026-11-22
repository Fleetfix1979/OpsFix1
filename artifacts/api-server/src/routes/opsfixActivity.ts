import { timingSafeEqual } from "node:crypto";
import { Router, type IRouter } from "express";
import { and, sql } from "drizzle-orm";
import { GetOpsFixActivityQueryParams, GetOpsFixActivityResponse } from "@workspace/api-zod";
import { assistantQueriesTable, db } from "@workspace/db";

const TIMEZONE = "America/Chicago";
const monthFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: TIMEZONE, year: "numeric", month: "2-digit",
});

function hasValidBearer(header: string | undefined, secret: string | undefined): boolean {
  const token = header?.match(/^Bearer +(\S+)$/i)?.[1];
  if (!token || !secret) return false;
  const actual = Buffer.from(token);
  const expected = Buffer.from(secret);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

function chicagoMonth(date: Date): string {
  const parts = monthFormatter.formatToParts(date);
  const year = parts.find(part => part.type === "year")!.value;
  const month = parts.find(part => part.type === "month")!.value;
  return `${year}-${month}`;
}

export function createOpsFixActivityRouter(
  bearer = () => process.env.GEORGE_API_TOKEN,
  now = () => new Date(),
): IRouter {
  const router: IRouter = Router();
  router.get("/bot/opsfix-activity", async (req, res): Promise<void> => {
    res.set("Cache-Control", "no-store");
    if (!hasValidBearer(req.get("authorization"), bearer())) {
      res.set("WWW-Authenticate", "Bearer").status(401).json({ error: "Unauthorized" });
      return;
    }

    const query = GetOpsFixActivityQueryParams.safeParse(req.query);
    if (!query.success || (req.query.month !== undefined && typeof req.query.month !== "string")) {
      res.status(400).json({ error: "month must be a valid YYYY-MM" });
      return;
    }
    const month = query.data.month ?? chicagoMonth(now());
    const monthStart = sql`${`${month}-01`}::timestamp`;
    // created_at is stored as a UTC timestamp without a time zone. Convert
    // both Chicago midnights independently, since their DST offsets can differ.
    const start = sql`(${monthStart} AT TIME ZONE ${TIMEZONE}) AT TIME ZONE 'UTC'`;
    const end = sql`((${monthStart} + interval '1 month') AT TIME ZONE ${TIMEZONE}) AT TIME ZONE 'UTC'`;
    const assistantQuestions = await db.$count(assistantQueriesTable, and(
      sql`${assistantQueriesTable.createdAt} >= (${start})`,
      sql`${assistantQueriesTable.createdAt} < (${end})`,
    ));
    res.json(GetOpsFixActivityResponse.parse({ month, timezone: TIMEZONE, assistantQuestions }));
  });
  return router;
}

export default createOpsFixActivityRouter();
