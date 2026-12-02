import { createHash } from "node:crypto";
import { and, eq, gt, sql } from "drizzle-orm";
import {
  db, assistantConversationsTable, assistantAnswerCacheTable, type AssistantTurn,
} from "@workspace/db";
import type { OrgContext } from "../middlewares/tenancy";
import { assistantCorpusVersion } from "./assistantSearch";
import { isReferentialQuestion } from "./assistantRetrieval";
import { GROUNDING_VERSION } from "./assistantGrounding";
import { ASSISTANT_MODEL, assistantReasoningEffort } from "./assistantGeneration";

export function digest(value: unknown) {
  return createHash("sha256").update(JSON.stringify(value)).digest("hex");
}
export function normalizeQuestion(question: string) {
  // Keep punctuation: negations, decimals and part numbers must not collide.
  return question.normalize("NFKC").toLowerCase().replace(/\s+/g, " ").trim();
}
export function sessionKey(ctx: OrgContext, groupKey?: string | null) {
  return digest([ctx.organizationId, ctx.userId, ctx.role, ctx.groupKey, groupKey ?? null]);
}
export async function loadAssistantSession(ctx: OrgContext, groupKey?: string | null) {
  const key = sessionKey(ctx, groupKey);
  const version = digest([GROUNDING_VERSION, await assistantCorpusVersion(ctx)]);
  const [row] = await db.select().from(assistantConversationsTable)
    .where(and(eq(assistantConversationsTable.key, key),
      eq(assistantConversationsTable.organizationId, ctx.organizationId),
      eq(assistantConversationsTable.userId, ctx.userId))).limit(1);
  // Never replay restricted or outdated answers after document/access changes.
  return { key, version, turns: row?.corpusVersion === version ? row.turns : [] };
}
export function answerCacheKey(ctx: OrgContext, groupKey: string | null | undefined, question: string, turns: AssistantTurn[],
  inputs: { corpusVersion?: string; sources?: unknown; streaming?: boolean } = {}) {
  // Shared by a team/visibility scope, not across organizations or histories.
  return digest([GROUNDING_VERSION, ASSISTANT_MODEL, assistantReasoningEffort(question),
    ctx.organizationId, ctx.userId, ctx.name, ctx.role, ctx.groupKey,
    groupKey ?? null, question, isReferentialQuestion(question) ? turns.slice(-3) : [], inputs]);
}
export async function getCachedAnswer(key: string, version: string) {
  const [row] = await db.select().from(assistantAnswerCacheTable).where(and(
    eq(assistantAnswerCacheTable.key, key), eq(assistantAnswerCacheTable.corpusVersion, version),
    gt(assistantAnswerCacheTable.createdAt, new Date(Date.now() - 60 * 60 * 1000)),
  )).limit(1);
  return row;
}
export async function saveAssistantTurn(ctx: OrgContext, key: string, version: string, turn: AssistantTurn) {
  await db.insert(assistantConversationsTable).values({
    key, organizationId: ctx.organizationId, userId: ctx.userId, corpusVersion: version, turns: [turn],
  }).onConflictDoUpdate({ target: assistantConversationsTable.key, set: {
    corpusVersion: version, updatedAt: new Date(),
    turns: sql`(SELECT coalesce(jsonb_agg(value ORDER BY ord), '[]'::jsonb)
      FROM jsonb_array_elements(
        (CASE WHEN ${assistantConversationsTable.corpusVersion} = ${version}
          THEN ${assistantConversationsTable.turns} ELSE '[]'::jsonb END) ||
        ${JSON.stringify([turn])}::jsonb
      ) WITH ORDINALITY AS history(value, ord)
      WHERE ord > jsonb_array_length(
        (CASE WHEN ${assistantConversationsTable.corpusVersion} = ${version}
          THEN ${assistantConversationsTable.turns} ELSE '[]'::jsonb END) ||
        ${JSON.stringify([turn])}::jsonb
      ) - 50)`,
  } });
}
export async function cacheAssistantAnswer(ctx: OrgContext, key: string, version: string, result: AssistantTurn["result"], outcome: string) {
  // Only validated company answers are reusable. Negative coverage is a model
  // judgment, not an authoritative declaration that documentation is absent.
  if (outcome !== "grounded" || result.aiAssisted || !result.citations.length) return;
  await db.insert(assistantAnswerCacheTable).values({
    key, organizationId: ctx.organizationId, corpusVersion: version, result, outcome,
  }).onConflictDoUpdate({ target: assistantAnswerCacheTable.key, set: {
    corpusVersion: version, result, outcome, createdAt: new Date(),
  } });
}
