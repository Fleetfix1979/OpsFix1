import { Router } from "express";
import { clerkClient } from "@clerk/express";
import { and, desc, eq } from "drizzle-orm";
import { db, userFeedbackTable, type UserFeedback } from "@workspace/db";
import { CreateUserFeedbackBody, UpdateUserFeedbackBody } from "@workspace/api-zod";
import { getOrg, type OrgContext } from "../middlewares/tenancy";

type UsernameResolver = (context: OrgContext) => Promise<string>;
const resolveUsername: UsernameResolver = async (context) => {
  const user = await clerkClient.users.getUser(context.clerkUserId);
  // Not all OpsFix accounts have a username; in that case use the same
  // authenticated display identity shown by OpsFix, never a client-supplied name.
  return user.username || context.name || context.email || context.clerkUserId;
};

function serialize(row: UserFeedback) {
  return {
    id: row.id, username: row.username, role: row.role, groupKey: row.groupKey,
    page: row.page, category: row.category, text: row.text, status: row.status,
    createdAt: row.createdAt.toISOString(), updatedAt: row.updatedAt.toISOString(),
  };
}

/** Username injection is a test seam only, never controlled by HTTP input. */
export function createFeedbackRouter(usernameFor: UsernameResolver = resolveUsername) {
  const router = Router();
  router.post("/feedback", async (req, res) => {
    const context = getOrg(req);
    const parsed = CreateUserFeedbackBody.strict().safeParse(req.body);
    if (!parsed.success || !parsed.data.text.trim()) {
      res.status(400).json({ error: "Enter feedback (1–10,000 characters) and a valid page." });
      return;
    }
    const input = parsed.data;
    if (!input.page.startsWith("/") || input.page.startsWith("//") || /[\\\u0000-\u001f]/.test(input.page)) {
      res.status(400).json({ error: "Page must be an internal OpsFix path." });
      return;
    }
    let username: string;
    try {
      username = await usernameFor(context);
    } catch {
      req.log?.warn({ operation: "feedback-identity" }, "Feedback identity lookup failed");
      res.status(503).json({ error: "Could not verify your OpsFix identity. Please try again; your feedback has not been submitted." });
      return;
    }
    const [saved] = await db.insert(userFeedbackTable).values({
      organizationId: context.organizationId, userId: context.userId,
      username, role: context.role, groupKey: context.groupKey,
      // Store only path, never auth tokens/customer identifiers in query strings.
      page: input.page.split(/[?#]/, 1)[0]!,
      category: input.category ?? null, text: input.text.trim(),
    }).returning();
    res.status(201).json(serialize(saved!));
  });
  router.get("/feedback", async (req, res) => {
    const context = getOrg(req);
    if (!["owner", "admin"].includes(context.role)) {
      res.status(403).json({ error: "Only company owners and admins can review feedback." });
      return;
    }
    const rows = await db.select().from(userFeedbackTable)
      .where(eq(userFeedbackTable.organizationId, context.organizationId))
      .orderBy(desc(userFeedbackTable.createdAt), desc(userFeedbackTable.id));
    res.json(rows.map(serialize));
  });
  router.patch("/feedback/:id", async (req, res) => {
    const context = getOrg(req);
    if (!["owner", "admin"].includes(context.role)) {
      res.status(403).json({ error: "Only company owners and admins can review feedback." });
      return;
    }
    const id = Number(req.params.id);
    const parsed = UpdateUserFeedbackBody.strict().safeParse(req.body);
    if (!Number.isSafeInteger(id) || id < 1 || !parsed.success) {
      res.status(400).json({ error: "Provide a valid feedback ID and status." });
      return;
    }
    const [saved] = await db.update(userFeedbackTable).set({
      status: parsed.data.status,
      reviewedBy: parsed.data.status === "new" ? null : context.userId,
      updatedAt: new Date(),
    }).where(and(eq(userFeedbackTable.id, id), eq(userFeedbackTable.organizationId, context.organizationId))).returning();
    if (!saved) {
      res.status(404).json({ error: "Feedback not found." });
      return;
    }
    res.json(serialize(saved));
  });
  return router;
}

export default createFeedbackRouter();
