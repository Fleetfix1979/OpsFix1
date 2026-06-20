import { Router, type IRouter } from "express";
import { db, companyTable } from "@workspace/db";
import { eq, and } from "drizzle-orm";
import { UpdateCompanyProfileBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";

const router: IRouter = Router();

async function getOrCreate(organizationId: number) {
  const [existing] = await db
    .select()
    .from(companyTable)
    .where(eq(companyTable.organizationId, organizationId))
    .limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(companyTable)
    .values({ name: "Your Company", organizationId })
    .returning();
  return created!;
}

router.get("/company", async (req, res) => {
  const { organizationId } = getOrg(req);
  const row = await getOrCreate(organizationId);
  res.json(row);
});

router.put("/company", async (req, res) => {
  const { organizationId } = getOrg(req);
  const body = UpdateCompanyProfileBody.parse(req.body);
  const current = await getOrCreate(organizationId);
  const [row] = await db
    .update(companyTable)
    .set(body)
    .where(
      and(
        eq(companyTable.id, current.id),
        eq(companyTable.organizationId, organizationId),
      ),
    )
    .returning();
  res.json(row);
});

export default router;
