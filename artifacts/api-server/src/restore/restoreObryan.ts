import { eq } from "drizzle-orm";
import {
  db,
  organizationsTable,
  companyTable,
  valuesTable,
  goalsTable,
  memosTable,
  rolesTable,
  meetingsTable,
  projectsTable,
  tasksTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
  playbooksTable,
} from "@workspace/db";
import { logger } from "../lib/logger";
import snapshotJson from "./obryan-snapshot.json";

const ORG_DOMAIN = "obryanautorepair.com";

// The snapshot is a flat data dump exported from the development database.
// Typed loosely on purpose: rows are cast to each table's insert type at use.
const snapshot = snapshotJson as Record<string, any>;

/**
 * One-time restore of the curated O'Bryan Solutions workspace into a fresh
 * (production) database. Gated behind RESTORE_OBRYAN so it never runs by
 * default. It converts the single, un-claimed bootstrap organization into
 * O'Bryan and loads the full snapshot, so the already-signed-in owner stays
 * attached to the org and lands directly in their data (no re-onboarding).
 *
 * Safe to leave wired up: it skips unless the database is in exactly the
 * one expected state (a single org with no domain and no data, or an existing
 * O'Bryan org that has not been populated yet).
 */
export async function maybeRestoreObryan(): Promise<void> {
  if (process.env.RESTORE_OBRYAN !== "true") return;
  if (!process.env.DATABASE_URL) return;

  try {
    let [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));

    if (!org) {
      const allOrgs = await db.select().from(organizationsTable);
      const blank = allOrgs.filter((o) => !o.domain);
      if (allOrgs.length === 1 && blank.length === 1) {
        org = blank[0];
      } else {
        logger.warn(
          { orgCount: allOrgs.length },
          "RESTORE_OBRYAN: no O'Bryan org and target is ambiguous; skipping",
        );
        return;
      }
    }
    const orgId = org.id;

    const [existing] = await db
      .select()
      .from(playbooksTable)
      .where(eq(playbooksTable.organizationId, orgId))
      .limit(1);
    if (existing) {
      logger.info(
        { orgId },
        "RESTORE_OBRYAN: organization already has data; skipping",
      );
      return;
    }

    logger.info({ orgId }, "RESTORE_OBRYAN: restoring O'Bryan data...");

    // All writes run in a single transaction so the restore is all-or-nothing:
    // a failure rolls everything back, leaving the org un-converted so the next
    // boot can retry cleanly (no partial / duplicated state).
    await db.transaction(async (tx) => {
      const withOrg = (rows: any[]) =>
        rows.map((r) => ({ ...r, organizationId: orgId }));

      await tx
        .update(organizationsTable)
        .set({
          name: "O'Bryan Solutions",
          domain: ORG_DOMAIN,
          accessStatus: "free_domain",
          onboardingStatus: "complete",
          trialEndsAt: null,
        })
        .where(eq(organizationsTable.id, orgId));

      if (snapshot.company) {
        await tx
          .insert(companyTable)
          .values({ ...snapshot.company, organizationId: orgId } as any);
      }
      if (snapshot.values?.length)
        await tx.insert(valuesTable).values(withOrg(snapshot.values) as any);
      if (snapshot.goals?.length)
        await tx.insert(goalsTable).values(withOrg(snapshot.goals) as any);
      if (snapshot.memos?.length)
        await tx.insert(memosTable).values(withOrg(snapshot.memos) as any);
      if (snapshot.roles?.length)
        await tx.insert(rolesTable).values(withOrg(snapshot.roles) as any);
      if (snapshot.meetings?.length)
        await tx
          .insert(meetingsTable)
          .values(withOrg(snapshot.meetings) as any);

      // Knowledge articles first so chunks and playbooks can reference new ids.
      const articleIdMap = new Map<number, number>();
      for (const a of snapshot.articles ?? []) {
        const { oldId, ...rest } = a;
        const [ins] = await tx
          .insert(knowledgeArticlesTable)
          .values({ ...rest, organizationId: orgId } as any)
          .returning();
        if (ins) articleIdMap.set(oldId, ins.id);
      }
      if (snapshot.chunks?.length) {
        await tx.insert(knowledgeChunksTable).values(
          snapshot.chunks.map((c: any) => {
            const { oldArticleId, ...rest } = c;
            return {
              ...rest,
              organizationId: orgId,
              articleId: articleIdMap.get(oldArticleId),
            };
          }) as any,
        );
      }
      if (snapshot.playbooks?.length) {
        await tx.insert(playbooksTable).values(
          snapshot.playbooks.map((p: any) => {
            const { oldKnowledgeArticleId, ...rest } = p;
            return {
              ...rest,
              organizationId: orgId,
              knowledgeArticleId: oldKnowledgeArticleId
                ? (articleIdMap.get(oldKnowledgeArticleId) ?? null)
                : null,
            };
          }) as any,
        );
      }

      // Projects before tasks so tasks can reference the new project ids.
      const projectIdMap = new Map<number, number>();
      for (const pr of snapshot.projects ?? []) {
        const { oldId, ...rest } = pr;
        const [ins] = await tx
          .insert(projectsTable)
          .values({ ...rest, organizationId: orgId } as any)
          .returning();
        if (ins) projectIdMap.set(oldId, ins.id);
      }
      if (snapshot.tasks?.length) {
        await tx.insert(tasksTable).values(
          snapshot.tasks.map((t: any) => {
            const { oldProjectId, ...rest } = t;
            return {
              ...rest,
              organizationId: orgId,
              projectId: projectIdMap.get(oldProjectId),
            };
          }) as any,
        );
      }
    });

    logger.info(
      { orgId },
      "RESTORE_OBRYAN: O'Bryan data restored successfully",
    );
  } catch (err) {
    logger.error({ err }, "RESTORE_OBRYAN failed");
  }
}
