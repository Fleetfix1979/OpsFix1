import assert from "node:assert/strict";
import test from "node:test";
import { eq, inArray } from "drizzle-orm";
import { db, organizationsTable, knowledgeArticlesTable, knowledgeChunksTable, playbooksTable } from "@workspace/db";
import { applyCourierPartsPickupForOrganization } from "../src/restore/applyUberPartsDeliveryStandard";
import { COURIER_PARTS_PICKUP } from "../src/restore/courierPartsPickup";
import { rankAssistantChunks } from "../src/lib/assistantRetrieval";

test("courier update is company-scoped, linked, searchable and preserves later edits", async () => {
  const orgs = await db.insert(organizationsTable).values([
    { name: "Courier target" }, { name: "Other courier company" },
  ]).returning();
  const target = orgs[0]!;
  try {
    const original = await db.insert(knowledgeArticlesTable).values(orgs.map((org) => ({
      organizationId: org.id, title: "How to Set Up an Uber Ride for Parts Delivery",
      source: "Standard", category: "Operations", summary: "Existing guide",
      body: "Existing manager guide and training link: https://example.com/training",
    }))).returning();
    assert.equal(await applyCourierPartsPickupForOrganization(target.id), true);
    const [article] = await db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.id, original[0]!.id));
    assert.equal(article!.title, COURIER_PARTS_PICKUP.title);
    assert.match(article!.body, /417-622-6226/);
    assert.match(article!.body, /Scott Free.*Tekmetric/);
    assert.match(article!.body, /https:\/\/example.com\/training/);
    assert.match(article!.body, /\$40–\$60/);
    assert.match(article!.body, /\$20 cash tip/);
    assert.match(article!.body, /Uber Central/);
    const [playbook] = await db.select().from(playbooksTable).where(eq(playbooksTable.organizationId, target.id));
    assert.equal(playbook!.knowledgeArticleId, article!.id);
    assert.equal(playbook!.steps.length, COURIER_PARTS_PICKUP.steps.length);
    const chunks = await db.select().from(knowledgeChunksTable).where(eq(knowledgeChunksTable.articleId, article!.id));
    assert.ok(chunks.length);
    for (const question of ["Who are our couriers?", "How do I get parts from Joplin?", "How do I arrange Uber parts pickup?", "Helena phone number"]) {
      const ranked = rankAssistantChunks(chunks.map((chunk) => ({
        ...chunk, title: article!.title, source: article!.source,
        category: article!.category, groupKey: article!.groupKey,
      })), question);
      assert.equal(ranked.hasRealMatch, true, question);
    }
    const [other] = await db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.id, original[1]!.id));
    assert.equal(other!.body, original[1]!.body);
    await db.update(knowledgeArticlesTable).set({ body: "Later manager edit" }).where(eq(knowledgeArticlesTable.id, article!.id));
    await db.update(playbooksTable).set({ steps: ["Later playbook edit"] }).where(eq(playbooksTable.id, playbook!.id));
    assert.equal(await applyCourierPartsPickupForOrganization(target.id), false);
    const [unchanged] = await db.select().from(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.id, article!.id));
    assert.equal(unchanged!.body, "Later manager edit");
    const [unchangedPlaybook] = await db.select().from(playbooksTable).where(eq(playbooksTable.id, playbook!.id));
    assert.deepEqual(unchangedPlaybook!.steps, ["Later playbook edit"]);
    const afterChunks = await db.select().from(knowledgeChunksTable).where(eq(knowledgeChunksTable.articleId, article!.id));
    assert.deepEqual(afterChunks, chunks);
    // A company with no previous Uber guide also receives a complete linked entry.
    await db.delete(knowledgeArticlesTable).where(eq(knowledgeArticlesTable.id, original[1]!.id));
    assert.equal(await applyCourierPartsPickupForOrganization(orgs[1]!.id), true);
    const [fresh] = await db.select().from(playbooksTable).where(eq(playbooksTable.organizationId, orgs[1]!.id));
    assert.ok(fresh!.knowledgeArticleId);
  } finally {
    await db.delete(organizationsTable).where(inArray(organizationsTable.id, orgs.map((org) => org.id)));
  }
});
