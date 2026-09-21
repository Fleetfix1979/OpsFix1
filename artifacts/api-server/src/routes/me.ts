import { Router, type IRouter } from "express";
import { db, membershipsTable, organizationsTable } from "@workspace/db";
import { asc, eq } from "drizzle-orm";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

router.get("/me", async (req, res) => {
  const ctx = getOrg(req);
  const organizations = await db
    .select({
      id: organizationsTable.id,
      name: organizationsTable.name,
      role: membershipsTable.role,
    })
    .from(membershipsTable)
    .innerJoin(
      organizationsTable,
      eq(organizationsTable.id, membershipsTable.organizationId),
    )
    .where(eq(membershipsTable.userId, ctx.userId))
    .orderBy(asc(organizationsTable.id));

  res.json({
    user: {
      id: ctx.userId,
      email: ctx.email,
      name: ctx.name,
    },
    organization: {
      id: ctx.organization.id,
      name: ctx.organization.name,
      domain: ctx.organization.domain ?? null,
      accessStatus: ctx.organization.accessStatus,
      onboardingStatus: ctx.organization.onboardingStatus,
      trialEndsAt: ctx.organization.trialEndsAt
        ? ctx.organization.trialEndsAt.toISOString()
        : null,
    },
    role: ctx.role,
    groupKey: ctx.groupKey,
    organizations,
  });
});

export default router;
