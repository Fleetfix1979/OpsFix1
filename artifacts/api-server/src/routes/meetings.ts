import { Router, type IRouter } from "express";
import { db, meetingsTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { CreateMeetingBody, UpdateMeetingBody } from "@workspace/api-zod";

const router: IRouter = Router();

router.get("/meetings", async (_req, res) => {
  const rows = await db.select().from(meetingsTable).orderBy(meetingsTable.id);
  res.json(
    rows.map((m) => ({
      ...m,
      nextDate: m.nextDate ?? null,
      groupKey: m.groupKey ?? null,
    })),
  );
});

router.get("/meetings/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .select()
    .from(meetingsTable)
    .where(eq(meetingsTable.id, id));
  if (!row) { res.status(404).json({ error: "Meeting not found" }); return; }
  res.json({ ...row, nextDate: row.nextDate ?? null });
});

router.post("/meetings", async (req, res) => {
  const body = CreateMeetingBody.parse(req.body);
  const [row] = await db.insert(meetingsTable).values(body).returning();
  res.status(201).json({ ...row!, nextDate: row!.nextDate ?? null });
});

router.patch("/meetings/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateMeetingBody.parse(req.body);
  const [row] = await db
    .update(meetingsTable)
    .set(body)
    .where(eq(meetingsTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Meeting not found" }); return; }
  res.json({ ...row, nextDate: row.nextDate ?? null });
});

router.delete("/meetings/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(meetingsTable)
    .where(eq(meetingsTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Meeting not found" }); return; }
  res.status(204).end();
});

export default router;
