import assert from "node:assert/strict";
import test from "node:test";
import { eq, inArray } from "drizzle-orm";
import {
  db, organizationsTable, knowledgeArticlesTable, knowledgeChunksTable,
  playbooksTable, rolesTable, memosTable, meetingsTable,
} from "@workspace/db";
import { applyMorningScheduleForOrganization } from "../src/restore/applyMorningSchedule";
import { correctMorningSchedule } from "../src/restore/morningSchedule";

test("only conflicting opening and meeting times change", () => {
  assert.equal(correctMorningSchedule("Be unlocked and operational by 6:30 AM CST."), "Be unlocked and operational by 7:00 AM CST.");
  assert.equal(correctMorningSchedule("7:00 AM CST: Sales & Service Advisor Meeting."), "7:15 AM CST: Sales & Service Advisor Meeting.");
  assert.equal(correctMorningSchedule("Be ready by 7:00 AM CST for the Sales meeting; deploy at 8:00 AM."), "Be ready by 7:15 AM CST for the Sales meeting; deploy at 8:00 AM.");
  assert.equal(correctMorningSchedule("7:30 AM Technician Meeting; 7:45 AM General Staff; 8:00 AM production; diagnostic fee $175; lunch 1 hour."), "7:30 AM Technician Meeting; 7:45 AM General Staff; 8:00 AM production; diagnostic fee $175; lunch 1 hour.");
  assert.equal(correctMorningSchedule("A customer called at 6:30 AM. Parts delivery at 7:00 AM."), "A customer called at 6:30 AM. Parts delivery at 7:00 AM.");
  const opening = correctMorningSchedule("The store must be open no later than **7:15 am**.\n- **7:15 am** — store open (no later than this).\n- **7:30 am** — start the morning meeting.", "Shop Opening Procedure (Opening Checklist)");
  assert.match(opening, /open no later than \*\*7:00 am\*\*/);
  assert.match(opening, /\*\*7:00 am\*\* — store open/);
  assert.match(opening, /7:15 am\*\* — Advisor & Sales/);
  assert.match(opening, /7:30 am\*\* — Technician/);
  assert.equal(correctMorningSchedule(opening, "Shop Opening Procedure (Opening Checklist)"), opening);
});

test("schedule correction preserves other companies, chunk IDs and later edits", async () => {
  const orgs = await db.insert(organizationsTable).values([
    { name: "Schedule correction target" }, { name: "Untouched company" },
  ]).returning();
  const [target, other] = orgs;
  assert.ok(target && other);
  try {
    const old = "Unlocked and operational by 6:30 AM CST. 7:00 AM Sales & Service Advisor Meeting. Technician Meeting 7:30 AM. Lunch policy unchanged.";
    const articles = await db.insert(knowledgeArticlesTable).values(orgs.map((org) => ({
      organizationId: org.id, title: "Managers Operations Playbook",
      source: "Standard", category: "Operations", summary: old, body: old,
    }))).returning();
    const [chunk] = await db.insert(knowledgeChunksTable).values({
      organizationId: target.id, articleId: articles[0]!.id, heading: "Schedule", content: old, ordinal: 0,
    }).returning();
    const [playbook] = await db.insert(playbooksTable).values({
      organizationId: target.id, title: "Store Manager", category: "Operations",
      description: old, steps: [old, "Diagnostic fee $175."], owner: "Store Manager",
    }).returning();
    const [role] = await db.insert(rolesTable).values({
      organizationId: target.id, title: "Store Manager", holder: "Manager", department: "Leadership", responsibilities: old,
    }).returning();
    const [memo] = await db.insert(memosTable).values({
      organizationId: target.id, title: "Morning", body: old, author: "Manager", category: "Operations",
    }).returning();
    const [meeting] = await db.insert(meetingsTable).values({
      organizationId: target.id, title: "Sales", cadence: "daily", owner: "Manager", agenda: old,
    }).returning();
    assert.equal(await applyMorningScheduleForOrganization(target.id), true);
    const [changed] = await db.select().from(knowledgeChunksTable).where(eq(knowledgeChunksTable.id, chunk!.id));
    assert.equal(changed!.content, correctMorningSchedule(old));
    assert.equal(changed!.heading, "Schedule");
    assert.equal(changed!.ordinal, 0);
    const [foreign] = await db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.id, articles[1]!.id));
    assert.equal(foreign!.body, old);
    const [updatedPlaybook] = await db.select().from(playbooksTable).where(eq(playbooksTable.id, playbook!.id));
    assert.equal(updatedPlaybook!.steps[0], correctMorningSchedule(old));
    assert.equal(updatedPlaybook!.steps[1], "Diagnostic fee $175.");
    for (const [table, id, field] of [
      [rolesTable, role!.id, "responsibilities"],
      [memosTable, memo!.id, "body"],
      [meetingsTable, meeting!.id, "agenda"],
    ] as const) {
      const [row] = await db.select().from(table).where(eq(table.id, id));
      assert.equal((row as unknown as Record<string, unknown>)[field], correctMorningSchedule(old));
    }
    await db.update(knowledgeArticlesTable).set({ body: "Manager's later edit: 6:30 AM" })
      .where(eq(knowledgeArticlesTable.id, articles[0]!.id));
    assert.equal(await applyMorningScheduleForOrganization(target.id), false);
    const [edited] = await db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.id, articles[0]!.id));
    assert.equal(edited!.body, "Manager's later edit: 6:30 AM");
  } finally {
    await db.delete(organizationsTable).where(inArray(organizationsTable.id, orgs.map((org) => org.id)));
  }
});
