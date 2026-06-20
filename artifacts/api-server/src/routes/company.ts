import { Router, type IRouter } from "express";
import { db, companyTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { UpdateCompanyProfileBody } from "@workspace/api-zod";

const router: IRouter = Router();

async function getOrCreate() {
  const [existing] = await db.select().from(companyTable).limit(1);
  if (existing) return existing;
  const [created] = await db
    .insert(companyTable)
    .values({ name: "Your Company" })
    .returning();
  return created!;
}

router.get("/company", async (_req, res) => {
  const row = await getOrCreate();
  res.json(row);
});

router.put("/company", async (req, res) => {
  const body = UpdateCompanyProfileBody.parse(req.body);
  const current = await getOrCreate();
  const [row] = await db
    .update(companyTable)
    .set(body)
    .where(eq(companyTable.id, current.id))
    .returning();
  res.json(row);
});

export default router;
