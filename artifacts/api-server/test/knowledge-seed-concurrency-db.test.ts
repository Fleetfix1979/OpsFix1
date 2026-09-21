import assert from "node:assert/strict";
import test from "node:test";
import { and, eq, sql } from "drizzle-orm";

test(
  "concurrent boot seeders create one article and preserve an existing edit",
  { timeout: 30_000 },
  async (t) => {
    const databaseUrl = process.env.DATABASE_URL;
    if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
      t.skip("DATABASE_URL for the development database is required");
      return;
    }

    const { db, organizationsTable, knowledgeArticlesTable } =
      await import("@workspace/db");
    try {
      await db.execute(sql`select 1`);
    } catch {
      t.skip("development database is unavailable");
      return;
    }
    const { ingestSeedArticleIfAbsent } =
      await import("../src/lib/knowledgeIngest.ts");

    const marker = `seed-concurrency-${Date.now()}-${Math.random()}`;
    const [org] = await db
      .insert(organizationsTable)
      .values({ name: marker, domain: null, accessStatus: "trialing" })
      .returning();
    assert.ok(org);

    const article = {
      title: `${marker}-standard`,
      source: "Standard",
      category: "Test",
      groupKey: null,
      summary: "Seeded summary",
      body: "Seeded policy body long enough to produce a knowledge chunk.",
    };

    try {
      const results = await Promise.all([
        db.transaction((tx) =>
          ingestSeedArticleIfAbsent(tx, org.id, article),
        ),
        db.transaction((tx) =>
          ingestSeedArticleIfAbsent(tx, org.id, article),
        ),
      ]);

      assert.equal(results.filter((id) => id !== null).length, 1);
      const created = await db
        .select()
        .from(knowledgeArticlesTable)
        .where(
          and(
            eq(knowledgeArticlesTable.organizationId, org.id),
            eq(knowledgeArticlesTable.title, article.title),
          ),
        );
      assert.equal(created.length, 1);

      await db
        .update(knowledgeArticlesTable)
        .set({ body: "Manager-edited policy body." })
        .where(eq(knowledgeArticlesTable.id, created[0]!.id));
      const laterResult = await db.transaction((tx) =>
        ingestSeedArticleIfAbsent(tx, org.id, {
          ...article,
          body: "A later boot must not replace the manager edit.",
        }),
      );
      assert.equal(laterResult, null);

      const [preserved] = await db
        .select({ body: knowledgeArticlesTable.body })
        .from(knowledgeArticlesTable)
        .where(eq(knowledgeArticlesTable.id, created[0]!.id));
      assert.equal(preserved?.body, "Manager-edited policy body.");
    } finally {
      await db
        .delete(organizationsTable)
        .where(eq(organizationsTable.id, org.id));
    }
  },
);