import { knowledgeArticlesTable } from "@workspace/db";
import { eq, isNull, or, type SQL } from "drizzle-orm";

export type KnowledgeAccessContext = {
  role: string;
  groupKey: string | null;
};

export type GroupScopedArticle = {
  groupKey: string | null;
};

/**
 * Canonical role-group policy. Keep both API response filtering and assistant
 * retrieval on this predicate so an omitted SQL clause cannot expose content.
 */
export function canAccessKnowledgeArticle(
  ctx: KnowledgeAccessContext,
  article: GroupScopedArticle,
): boolean {
  return (
    ctx.role === "owner" ||
    article.groupKey === null ||
    (ctx.groupKey !== null && article.groupKey === ctx.groupKey)
  );
}

export function visibleKnowledgeArticles<T extends GroupScopedArticle>(
  ctx: KnowledgeAccessContext,
  articles: readonly T[],
): T[] {
  return articles.filter((article) => canAccessKnowledgeArticle(ctx, article));
}

export function findVisibleKnowledgeArticle<T extends GroupScopedArticle>(
  ctx: KnowledgeAccessContext,
  articles: readonly T[],
): T | undefined {
  return articles.find((article) => canAccessKnowledgeArticle(ctx, article));
}

/**
 * Database-side equivalent of canAccessKnowledgeArticle. The in-memory policy
 * remains a defense in depth at each response/retrieval boundary.
 */
export function knowledgeScopeFilter(
  ctx: KnowledgeAccessContext,
): SQL | undefined {
  if (ctx.role === "owner") return undefined;
  if (ctx.groupKey) {
    return or(
      isNull(knowledgeArticlesTable.groupKey),
      eq(knowledgeArticlesTable.groupKey, ctx.groupKey),
    );
  }
  return isNull(knowledgeArticlesTable.groupKey);
}