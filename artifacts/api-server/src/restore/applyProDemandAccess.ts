import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { chunkBody } from "../lib/knowledgeIngest";
import { logger } from "../lib/logger";

const ORG_DOMAIN = "obryanautorepair.com";

// ProDemand (Mitchell 1) access credentials and training resources, scoped by
// role group: the management version (store managers + shop leads) includes
// the account number; the technician version leaves it off, per the owner's
// instruction. Kept as boot updaters so they reach the live O'Bryan org on the
// next deploy without a migration.

const TRAINING = `## Training and self-help
- Learning Center: open ProDemand and use the built-in Learning Center / Self-Help section for guided training.
- Getting started with 1Search Plus: covered in the Learning Center and the quick start video.
- Mitchell 1 YouTube channel: short, focused training videos to help you learn the key features fast — search "Mitchell 1" on YouTube.
- Quick Start Video: linked from the ProDemand welcome email and the Learning Center.

## Support
- Mitchell 1 support line: (888) 724-6742
- Mitchell 1, 16067 Babcock St, San Diego, CA 92127`;

const CREDS_COMMON = `## Access
- Website: www.ProDemand.com
- Username: Pitt2501
- Password: Pitt2501$!$

Please keep your credentials safe at all times.`;

type ArticleDef = {
  title: string;
  source: string;
  category: string;
  groupKey: string | null;
  summary: string;
  body: string;
};

const TRUCK_TRAINING = `## Training and self-help
- Learning Center: open TruckSeries and use the built-in Learning Center / Self-Help section for guided training.
- Getting started with 1Search Plus: covered in the Learning Center.
- One-on-One Training: schedule a session with Mitchell 1 to quickly master TruckSeries.
- Training Videos: short, focused videos to help you learn the key features fast.

## Support
- Mitchell 1 support line: (888) 724-6742
- Mitchell 1, 16067 Babcock St, San Diego, CA 92127`;

const TRUCK_CREDS_COMMON = `## Access
- Website: Truck.ProDemand.com
- Username: Pitt2501
- Password: Pitt2501$!$

Please keep your credentials safe at all times.`;

const TRUCK_INTRO = `TruckSeries is our Mitchell 1 one-stop information source for estimating labor times, diagnosing, and repairing Class 4-8 trucks.`;

const ARTICLES: ArticleDef[] = [
  {
    title: "TruckSeries Login, Account Number & Training (Managers & Shop Leads)",
    source: "Standard",
    category: "Shop Tools & Logins",
    groupKey: "management",
    summary:
      "TruckSeries (Mitchell 1) login credentials, account number, training resources, and the Mitchell 1 support line for store managers and shop leads. Covers labor times, diagnosis, and repair for Class 4-8 trucks.",
    body: `${TRUCK_INTRO} Store managers and shop leads use these credentials to access it.

${TRUCK_CREDS_COMMON}

## Account number
- Account Number: 1079008 (managers and shop leads only — do not share with technicians)

${TRUCK_TRAINING}`,
  },
  {
    title: "TruckSeries Login & Training (Technicians)",
    source: "Standard",
    category: "Shop Tools & Logins",
    groupKey: "technicians",
    summary:
      "TruckSeries (Mitchell 1) login credentials and training resources for technicians — labor times, diagnosis, and repair info for Class 4-8 trucks. See a manager for anything requiring the account number.",
    body: `${TRUCK_INTRO}

${TRUCK_CREDS_COMMON}

If anything requires the account number, see a store manager or shop lead.

${TRUCK_TRAINING}`,
  },
  {
    title: "ProDemand Login, Account Number & Training (Managers & Shop Leads)",
    source: "Standard",
    category: "Shop Tools & Logins",
    groupKey: "management",
    summary:
      "ProDemand (Mitchell 1) login credentials, account number, training resources, and the Mitchell 1 support line for store managers and shop leads.",
    body: `ProDemand is our Mitchell 1 repair information system. Store managers and shop leads use these credentials to access it.

${CREDS_COMMON}

## Account number
- Account Number: 1079008 (managers and shop leads only — do not share with technicians)

${TRAINING}`,
  },
  {
    title: "ProDemand Login & Training (Technicians)",
    source: "Standard",
    category: "Shop Tools & Logins",
    groupKey: "technicians",
    summary:
      "ProDemand (Mitchell 1) login credentials and training resources for technicians, plus the Mitchell 1 support line. See a manager for anything requiring the account number.",
    body: `ProDemand is our Mitchell 1 repair information system for looking up repair procedures, specs, wiring diagrams, and estimates.

${CREDS_COMMON}

If anything requires the account number, see a store manager or shop lead.

${TRAINING}`,
  },
];

// Idempotent: upserts both ProDemand access articles and their chunks for the
// O'Bryan org. Runs on every boot but only writes when content differs, so
// article ids stay stable (citations reference them).
export async function maybeApplyProDemandAccess(): Promise<void> {
  if (!process.env.DATABASE_URL) return;
  try {
    const [org] = await db
      .select()
      .from(organizationsTable)
      .where(eq(organizationsTable.domain, ORG_DOMAIN));
    if (!org) return;
    const orgId = org.id;

    const existingRows = await db
      .select()
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.organizationId, orgId),
          inArray(
            knowledgeArticlesTable.title,
            ARTICLES.map((a) => a.title),
          ),
        ),
      );

    for (const article of ARTICLES) {
      const existing = existingRows.find((r) => r.title === article.title);
      const upToDate =
        existing &&
        existing.body === article.body &&
        existing.summary === article.summary &&
        existing.source === article.source &&
        existing.category === article.category &&
        (existing.groupKey ?? null) === article.groupKey;
      if (upToDate) continue;

      await db.transaction(async (tx) => {
        let articleId: number;
        if (existing) {
          await tx
            .update(knowledgeArticlesTable)
            .set({
              source: article.source,
              category: article.category,
              groupKey: article.groupKey,
              summary: article.summary,
              body: article.body,
              updatedAt: new Date(),
            })
            .where(eq(knowledgeArticlesTable.id, existing.id));
          articleId = existing.id;
          await tx
            .delete(knowledgeChunksTable)
            .where(
              and(
                eq(knowledgeChunksTable.organizationId, orgId),
                eq(knowledgeChunksTable.articleId, articleId),
              ),
            );
        } else {
          const [created] = await tx
            .insert(knowledgeArticlesTable)
            .values({
              organizationId: orgId,
              title: article.title,
              source: article.source,
              category: article.category,
              groupKey: article.groupKey,
              summary: article.summary,
              body: article.body,
            })
            .returning();
          if (!created) return;
          articleId = created.id;
        }

        const chunks = chunkBody(article.body);
        if (chunks.length) {
          await tx.insert(knowledgeChunksTable).values(
            chunks.map((c, i) => ({
              organizationId: orgId,
              articleId,
              heading: c.heading,
              content: c.content,
              ordinal: i,
            })),
          );
        }
      });

      logger.info({ orgId, title: article.title }, "Applied ProDemand access article");
    }
  } catch (err) {
    logger.error({ err }, "maybeApplyProDemandAccess failed");
  }
}
