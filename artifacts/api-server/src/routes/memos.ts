import { Router, type IRouter } from "express";
import { db, memosTable, type Memo } from "@workspace/db";
import { eq, desc } from "drizzle-orm";
import { CreateMemoBody, UpdateMemoBody } from "@workspace/api-zod";

const router: IRouter = Router();

function serialize(m: Memo) {
  return {
    id: m.id,
    title: m.title,
    body: m.body,
    author: m.author,
    category: m.category,
    pinned: m.pinned,
    createdAt: m.createdAt.toISOString(),
  };
}

router.get("/memos", async (_req, res) => {
  const rows = await db
    .select()
    .from(memosTable)
    .orderBy(desc(memosTable.pinned), desc(memosTable.createdAt));
  res.json(rows.map(serialize));
});

router.get("/memos/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db.select().from(memosTable).where(eq(memosTable.id, id));
  if (!row) { res.status(404).json({ error: "Memo not found" }); return; }
  res.json(serialize(row));
});

router.post("/memos", async (req, res) => {
  const body = CreateMemoBody.parse(req.body);
  const [row] = await db.insert(memosTable).values(body).returning();
  res.status(201).json(serialize(row!));
});

router.patch("/memos/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const body = UpdateMemoBody.parse(req.body);
  const [row] = await db
    .update(memosTable)
    .set(body)
    .where(eq(memosTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Memo not found" }); return; }
  res.json(serialize(row));
});

router.delete("/memos/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) { res.status(400).json({ error: "Invalid id parameter" }); return; }
  const [row] = await db
    .delete(memosTable)
    .where(eq(memosTable.id, id))
    .returning();
  if (!row) { res.status(404).json({ error: "Memo not found" }); return; }
  res.status(204).end();
});

export default router;
