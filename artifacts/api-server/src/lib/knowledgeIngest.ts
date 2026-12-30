import {
  db,
  organizationsTable,
  knowledgeArticlesTable,
  knowledgeChunksTable,
} from "@workspace/db";
import { and, eq, inArray, sql } from "drizzle-orm";

type Tx = Parameters<Parameters<typeof db.transaction>[0]>[0];

export interface ArticleInput {
  title: string;
  source: string;
  category: string;
  groupKey?: string | null;
  approved?: boolean;
  summary: string;
  body: string;
}

export interface SeedArticleResult {
  organizationId: number;
  created: boolean;
  articleId: number | null;
}

export interface SeedArticleOptions {
  chunks?: { heading: string; content: string }[];
  existingTitles?: string[];
}

// Installs a boot article only when the organization does not already have an
// article with the seeded title. This is intentionally insert-only: managers
// may edit seeded articles, so startup must never reconcile their contents.
export async function seedArticleByDomain(
  domain: string,
  article: ArticleInput,
  options: SeedArticleOptions = {},
): Promise<SeedArticleResult | null> {
  const [organization] = await db
    .select({ id: organizationsTable.id })
    .from(organizationsTable)
    .where(eq(organizationsTable.domain, domain));
  if (!organization) return null;

  const articleId = await db.transaction((tx) =>
    ingestSeedArticleIfAbsent(
      tx,
      organization.id,
      article,
      options.existingTitles,
      options.chunks,
    ),
  );
  return {
    organizationId: organization.id,
    created: articleId !== null,
    articleId,
  };
}

// Splits article body text into reasonably sized chunks for the knowledge base.
export function chunkBody(body: string): { heading: string; content: string }[] {
  const paragraphs = body
    .split(/\n{2,}/)
    .map((p) => p.replace(/\s+\n/g, "\n").trim())
    .filter((p) => p.length >= 20);
  const chunks: { heading: string; content: string }[] = [];
  let buf = "";
  for (const p of paragraphs) {
    if ((buf + "\n\n" + p).length > 1200 && buf) {
      chunks.push({ heading: "", content: buf.trim() });
      buf = p;
    } else {
      buf = buf ? `${buf}\n\n${p}` : p;
    }
  }
  if (buf.trim().length >= 20) chunks.push({ heading: "", content: buf.trim() });
  return chunks;
}

// Renders a playbook's description + steps into a single article body. When a
// video guide exists it is appended as a markdown link so the knowledge detail
// view (and the assistant) can surface and embed it.
export function playbookBody(
  description: string,
  steps: string[],
  videoUrl?: string | null,
): string {
  const numbered = steps.map((s, i) => `${i + 1}. ${s}`).join("\n");
  let body = `${description}\n\nSteps:\n${numbered}`.trim();
  if (videoUrl && videoUrl.trim()) {
    body += `\n\nVideo Guide: [Watch the video guide](${videoUrl.trim()})`;
  }
  return body;
}

// Inserts an article and its chunks, returning the new article id.
export async function ingestArticle(
  tx: Tx,
  organizationId: number,
  article: ArticleInput,
  providedChunks?: { heading: string; content: string }[],
): Promise<number | null> {
  const [created] = await tx
    .insert(knowledgeArticlesTable)
    .values({
      organizationId,
      title: article.title,
      source: article.source,
      category: article.category,
      groupKey: article.groupKey ?? null,
      approved: article.approved ?? false,
      summary: article.summary,
      body: article.body,
    })
    .returning();
  if (!created) return null;
  const chunks = providedChunks ?? chunkBody(article.body);
  if (chunks.length) {
    await tx.insert(knowledgeChunksTable).values(
      chunks.map((c, i) => ({
        organizationId,
        articleId: created.id,
        heading: c.heading,
        content: c.content,
        ordinal: i,
      })),
    );
  }
  return created.id;
}

export async function ingestSeedArticleIfAbsent(
  tx: Tx,
  organizationId: number,
  article: ArticleInput,
  existingTitles: string[] = [article.title],
  providedChunks?: { heading: string; content: string }[],
): Promise<number | null> {
  await tx.execute(
    sql`select pg_advisory_xact_lock(${organizationId}, hashtext(${article.title}))`,
  );

  const [existing] = await tx
    .select({ id: knowledgeArticlesTable.id })
    .from(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.organizationId, organizationId),
        inArray(knowledgeArticlesTable.title, existingTitles),
      ),
    )
    .limit(1);
  if (existing) return null;

  return ingestArticle(tx, organizationId, article, providedChunks);
}
export async function updateArticle(
  tx: Tx,
  organizationId: number,
  articleId: number,
  updates: Partial<Omit<ArticleInput, "source">>,
): Promise<void> {
  await tx
    .update(knowledgeArticlesTable)
    .set({
      ...(updates.title !== undefined ? { title: updates.title } : {}),
      ...(updates.category !== undefined ? { category: updates.category } : {}),
      ...(updates.groupKey !== undefined ? { groupKey: updates.groupKey } : {}),
      ...(updates.summary !== undefined ? { summary: updates.summary } : {}),
      ...(updates.body !== undefined ? { body: updates.body } : {}),
      updatedAt: new Date(),
    })
    .where(
      and(
        eq(knowledgeArticlesTable.organizationId, organizationId),
        eq(knowledgeArticlesTable.id, articleId),
      ),
    );
  if (updates.body !== undefined) {
    await tx
      .delete(knowledgeChunksTable)
      .where(
        and(
          eq(knowledgeChunksTable.organizationId, organizationId),
          eq(knowledgeChunksTable.articleId, articleId),
        ),
      );
    const chunks = chunkBody(updates.body);
    if (chunks.length) {
      await tx.insert(knowledgeChunksTable).values(
        chunks.map((c, i) => ({
          organizationId,
          articleId,
          heading: c.heading,
          content: c.content,
          ordinal: i,
        })),
      );
    }
  }
}

// Removes an article and its chunks for an organization.
export async function removeArticle(
  tx: Tx,
  organizationId: number,
  articleId: number,
): Promise<void> {
  await tx
    .delete(knowledgeChunksTable)
    .where(
      and(
        eq(knowledgeChunksTable.organizationId, organizationId),
        eq(knowledgeChunksTable.articleId, articleId),
      ),
    );
  await tx
    .delete(knowledgeArticlesTable)
    .where(
      and(
        eq(knowledgeArticlesTable.organizationId, organizationId),
        eq(knowledgeArticlesTable.id, articleId),
      ),
    );
}

export interface PlaybookArticleInput {
  title: string;
  category: string;
  description: string;
  steps: string[];
  groupKey?: string | null;
  approved?: boolean;
  videoUrl?: string | null;
}

// Ingests a playbook into the knowledge base as a citable article.
export async function ingestPlaybook(
  tx: Tx,
  organizationId: number,
  playbook: PlaybookArticleInput,
): Promise<number | null> {
  const body = playbookBody(
    playbook.description,
    playbook.steps,
    playbook.videoUrl,
  );
  return ingestArticle(tx, organizationId, {
    title: playbook.title,
    source: "Playbook",
    category: playbook.category,
    groupKey: playbook.groupKey ?? null,
    approved: playbook.approved ?? false,
    summary: playbook.description,
    body,
  });
}
