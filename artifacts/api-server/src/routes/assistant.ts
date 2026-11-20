import { Router, type IRouter } from "express";
import {
  db,
  knowledgeArticlesTable,
  assistantQueriesTable,
  type AssistantTurn,
} from "@workspace/db";
import { eq, and, inArray, desc } from "drizzle-orm";
import { AskAssistantBody } from "@workspace/api-zod";
import { openai } from "@workspace/integrations-openai-ai-server";
import { getOrg } from "../middlewares/tenancy";
import { knowledgeScopeFilter } from "../lib/knowledgeAccess";
import { tokenize, type ScoredChunk } from "../lib/assistantRetrieval";
import { buildGroundedMessages } from "../lib/assistantAnswerContract";
import { GROUNDING_VERSION, recoverGroundedAnswer, sourceEvidence } from "../lib/assistantGrounding";
import { buildFallbackMessages, buildWebFallbackMessages } from "../lib/assistantFallbackContract";
import { AssistantTiming } from "../lib/assistantTiming";
import { retrieveAssistantDocuments } from "../lib/assistantSearch";
import { loadAssistantSession, answerCacheKey, getCachedAnswer, saveAssistantTurn, cacheAssistantAnswer } from "../lib/assistantSession";
import { ASSISTANT_MODEL, generateAssistantText, withConversation, retrievalQuestionFor, assistantReasoningEffort } from "../lib/assistantGeneration";
import { citedEcManualPdfPage } from "../restore/applyStellarEcCraneManuals";

const router: IRouter = Router();

router.get("/assistant/conversation", async (req, res) => {
  const groupKey = typeof req.query.groupKey === "string" ? req.query.groupKey : null;
  const session = await loadAssistantSession(getOrg(req), groupKey);
  res.setHeader("Cache-Control", "no-store");
  res.json({ turns: session.turns });
});

const GROUP_LABELS: Record<string, string> = {
  leadership: "Leadership",
  management: "the management team",
  sales: "Sales",
  technicians: "the technician team",
};

// Light-touch personalization: greet the signed-in person by name and frame
// answers for their role. This is tone only and must never alter the facts,
// the steps, or the citations.
function personalizationFor(
  firstName: string,
  roleLabel: string | undefined,
): string {
  if (!firstName) return "";
  return `\n\nYou are speaking directly with ${firstName}${
    roleLabel ? `, who works in ${roleLabel}` : ""
  }. Open with a brief, friendly greeting that uses their first name, and frame the steps for their role. This personalization affects tone only: never let it change the factual content, the steps, the systems named, or the citations, and never invent role-specific details that are not in the standards.`;
}

router.post("/assistant/ask", async (req, res) => {
  const ctx = getOrg(req);
  const { organizationId, name, userId } = ctx;
  const { question, groupKey } = AskAssistantBody.parse(req.body);
  const timing = new AssistantTiming();
  const streaming = req.get("accept")?.includes("text/event-stream") ?? false;
  let documentsRetrieved = 0;
  let cacheHit = false;
  let cacheStatus = "not_checked";
  let fallbackReason: string | null = null;
  let groundingMode = "pending";
  let evidence: ReturnType<typeof sourceEvidence> = [];
  let logged = false;
  const event = (type: string, data: object) => {
    if (!streaming || res.destroyed || res.writableEnded) return;
    if (!res.headersSent) {
      res.setHeader("Content-Type", "text/event-stream");
      res.setHeader("Cache-Control", "no-cache, no-transform");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();
    }
    res.write(`data: ${JSON.stringify({ type, ...data })}\n\n`);
  };
  const delta = streaming ? (text: string) => {
    timing.markFirstText();
    event("delta", { text });
  } : undefined;
  let answerOutcome = "incomplete";
  res.once("finish", () => {
    req.log?.info({
      organizationId,
      outcome: answerOutcome,
      statusCode: res.statusCode,
      documentsRetrieved, cacheHit,
      cacheStatus, fallbackReason, groundingMode, groundingVersion: GROUNDING_VERSION,
      sources: evidence,
      ...timing.snapshot(),
    }, "Assistant response timing");
  });

  // Usage logging for the owner report. Fire-and-forget: a logging failure
  // (e.g. the table missing in an un-migrated environment) must never break
  // the assistant itself.
  const logOutcome = (outcome: string) => {
    answerOutcome = outcome;
    if (logged) return;
    logged = true;
    const snapshot = timing.snapshot();
    void (async () => {
      try {
        await db.insert(assistantQueriesTable).values({
          organizationId,
          userId,
          userName: name ?? "",
          question: question.slice(0, 500),
          outcome,
          retrievalMs: snapshot.stagesMs.retrieval ?? 0,
          generationMs: (snapshot.stagesMs.groundedGeneration ?? 0) +
            (snapshot.stagesMs.webGeneration ?? 0) + (snapshot.stagesMs.generalGeneration ?? 0),
          totalMs: snapshot.totalMs,
          firstTextMs: snapshot.firstTextMs,
          documentsRetrieved, cacheHit,
        });
      } catch (err) {
        req.log?.error({ err }, "Assistant usage log failed");
      }
    })();
  };

  let session: Awaited<ReturnType<typeof loadAssistantSession>>;
  try {
    session = await timing.measure("retrieval", () => loadAssistantSession(ctx, groupKey));
  } catch (err) {
    req.log?.error({ err }, "Assistant session retrieval failed");
    logOutcome("error");
    res.status(503).json({ error: "The assistant is temporarily unavailable. Try again." });
    return;
  }
  let cacheKey = "";
  let correctedWords: string | undefined;
  const complete = async (result: AssistantTurn["result"], outcome: string) => {
    const displayed = correctedWords ? { ...result, correctedWords } : result;
    try {
      await saveAssistantTurn(ctx, session.key, session.version, { question, result: displayed });
    } catch (err) {
      req.log?.error({ err }, "Assistant conversation persistence failed");
      logOutcome("error");
      if (streaming) {
        event("error", { message: "The answer could not be saved. Please try again." });
        res.end();
      } else res.status(503).json({ error: "The answer could not be saved. Please try again." });
      return;
    }
    // Cache failures must not discard a successfully persisted answer.
    if (!cacheHit) {
      try { await cacheAssistantAnswer(ctx, cacheKey, session.version, result, outcome); }
      catch (err) { req.log?.error({ err }, "Assistant answer cache write failed"); }
    }
    logOutcome(outcome);
    if (streaming) {
      event("done", { result: displayed });
      res.end();
    } else res.json(displayed);
  };
  // Follow-ups include just the last three questions for retrieval. Prior
  // generated answers are NOT indexed or used as company source material.
  const retrievalQuestion = retrievalQuestionFor(question, session.turns);
  let top: ScoredChunk[];
  try {
    const { chunks, spelling } = await timing.measure("retrieval", () => retrieveAssistantDocuments(ctx, retrievalQuestion, groupKey));
    top = chunks;
    correctedWords = top.length ? spelling.correctedWords : undefined;
    if (correctedWords) event("correction", { correctedWords });
  } catch (err) {
    req.log?.error({ err }, "Assistant indexed retrieval failed");
    logOutcome("error");
    res.status(503).json({ error: "The assistant is temporarily unavailable. Try again." });
    return;
  }
  documentsRetrieved = top.length;
  evidence = sourceEvidence(top);
  // Retrieval is inexpensive and also fingerprints passage/chunk changes that
  // updated_at alone cannot cover. Cache hits log the exact current sources.
  cacheKey = answerCacheKey(ctx, groupKey, question, session.turns, {
    corpusVersion: session.version, sources: evidence, streaming,
  });
  try {
    const cached = await timing.measure("retrieval", () => getCachedAnswer(cacheKey, session.version));
    cacheStatus = cached ? "hit" : "miss";
    if (cached && cached.outcome === "grounded" && !cached.result.aiAssisted && cached.result.citations.length) {
      cacheHit = true;
      groundingMode = "cached_grounded";
      event("reset", { aiAssisted: false });
      delta?.(cached.result.answer);
      await complete(cached.result, cached.outcome);
      return;
    }
    if (cached) cacheStatus = "rejected_unvalidated";
  } catch (err) {
    cacheStatus = "read_error";
    req.log?.warn({ err }, "Assistant cache read failed");
  }
  const hasRealMatch = top.length > 0;

  // Sanitize the profile name before placing it in any prompt: take the first
  // token, keep only name characters, and cap length so a crafted display name
  // cannot be used to inject instructions.
  const firstName = ((name ?? "").trim().split(/\s+/)[0] ?? "")
    .replace(/[^\p{L}'-]/gu, "")
    .slice(0, 40);
  const roleLabel = groupKey ? GROUP_LABELS[groupKey] : undefined;

  // Web-augmented "not covered" answer path. Used when (a) nothing in the
  // corpus genuinely (lexically) matches the question, or (b) the grounded
  // model reviewed the matched standards and cited none of them (incidental
  // word overlap, e.g. "email" appearing somewhere, is not real coverage).
  // Strong unresolved matches never reach this path. Uncited general advice
  // receives no company background or prior answers, and is labeled non-policy.
  const respondUnanswered = async (reason: string) => {
    fallbackReason = reason;
    groundingMode = "general_guidance";
    event("reset", { aiAssisted: true });
    req.log?.info({ reason, groundingVersion: GROUNDING_VERSION, sources: evidence, cacheStatus }, "Assistant web fallback");
    const personalization = personalizationFor(firstName, roleLabel);
    // Never feed company procedures/prior generated answers into an uncited
    // general path. Relevant company facts must take the validated source path.
    const webMessages = withConversation(buildWebFallbackMessages(question, [], personalization), [], question);

    // Deterministic last-resort message if every AI path fails.
    const deadEnd = async () => {
      await complete({
        answer:
          "I hit a technical problem generating an answer for that one — try asking again in a moment. If it keeps failing, flag it to your manager so we can document the answer in the playbook.",
        citations: [],
        attachments: [],
      }, "dead_end");
    };

    // Preferred path: web-augmented answer via the Responses API + web_search.
    try {
      const webRequest = {
        model: ASSISTANT_MODEL,
        reasoning: { effort: "low" as const },
        max_output_tokens: 4096,
        tools: [{ type: "web_search" as const }],
        input: webMessages,
      };
      const resp = (await timing.measure("webGeneration", async () => {
        if (!streaming) return openai.responses.create(webRequest);
        const stream = await openai.responses.create({ ...webRequest, stream: true });
        let completed;
        for await (const item of stream) {
          if (item.type === "response.output_text.delta") delta?.(item.delta);
          if (item.type === "response.completed") completed = item.response;
          if (item.type === "response.failed") throw new Error("Web answer generation failed");
        }
        if (!completed) throw new Error("Web answer stream did not complete");
        // SDK streaming completion may omit the convenience output_text.
        return { ...completed, output_text: completed.output.filter(i => i.type === "message")
          .flatMap(i => i.content).filter(i => i.type === "output_text").map(i => i.text).join("") };
      })) as {
        output_text?: string;
        output?: Array<{
          type?: string;
          content?: Array<{
            annotations?: Array<{ type?: string; url?: string; title?: string }>;
          }>;
        }>;
      };

      const aiAnswer = (resp.output_text ?? "").trim();
      if (aiAnswer) {
        // Surface the web pages the model actually cited (url_citation
        // annotations), deduped, so staff can verify the outside sources.
        const webSourcesMap = new Map<string, { title: string; url: string }>();
        for (const item of resp.output ?? []) {
          if (item?.type !== "message") continue;
          for (const part of item.content ?? []) {
            for (const ann of part.annotations ?? []) {
              if (ann?.type === "url_citation" && typeof ann.url === "string") {
                if (!webSourcesMap.has(ann.url)) {
                  webSourcesMap.set(ann.url, {
                    title:
                      (ann.title && String(ann.title).trim()) || ann.url,
                    url: ann.url,
                  });
                }
              }
            }
          }
        }
        await complete({
          answer: aiAnswer,
          citations: [],
          attachments: [],
          aiAssisted: true,
          webSources: Array.from(webSourcesMap.values()).slice(0, 8),
        }, "web");
        return;
      }
    } catch (err) {
      req.log?.error({ err }, "Assistant web fallback error");
    }

    // Secondary path: plain general AI guidance (no web) if web search failed.
    event("reset", { aiAssisted: true });
    const fallbackMessages = withConversation(buildFallbackMessages(question, personalization), [], question);

    try {
      const aiAnswer = await timing.measure("generalGeneration", () => generateAssistantText(fallbackMessages, delta,
        undefined, assistantReasoningEffort(question)));
      if (aiAnswer) {
        await complete({
          answer: aiAnswer,
          citations: [],
          attachments: [],
          aiAssisted: true,
        }, "general_ai");
        return;
      }
    } catch (err) {
      req.log?.error({ err }, "Assistant fallback error");
    }

    event("reset", { aiAssisted: false });
    await deadEnd();
  };

  if (!hasRealMatch) {
    await respondUnanswered("no_real_match");
    return;
  }

  try {
    const recovery = await recoverGroundedAnswer(question, top, async (sources, retry) =>
      timing.measure("groundedGeneration", () => generateAssistantText(
        withConversation(buildGroundedMessages(question, sources, personalizationFor(firstName, roleLabel)), session.turns, question),
        // Buffer unvalidated text so a failed attempt cannot leak before reset.
        streaming ? () => {} : undefined, sources.length,
        retry ? "medium" : assistantReasoningEffort(question))));
    fallbackReason = recovery.failure;
    groundingMode = recovery.mode;
    if (recovery.mode === "fallback") {
      if (recovery.failure === "generation_error") throw new Error("Grounded generation failed");
      await respondUnanswered(recovery.failure ?? "no_matching_standard");
      return;
    }
    const { answer, sources: used, references } = recovery;
    req.log?.info({
      groundingVersion: GROUNDING_VERSION, groundingMode, fallbackReason,
      sources: evidence, selectedSources: sourceEvidence(used), cacheStatus,
    }, "Assistant grounding decision");
    event("reset", { aiAssisted: false });
    delta?.(answer);
    const citationSource = references.map((n) => used[n - 1]!);

    const citationsMap = new Map<string, ScoredChunk>();
    for (const c of citationSource) {
      const key = `${c.articleId}::${c.heading}`;
      if (!citationsMap.has(key)) citationsMap.set(key, c);
    }
    const citations = Array.from(citationsMap.values()).map((c) => ({
      articleId: c.articleId,
      title: c.title,
      source: c.source,
      heading: c.heading,
      ...citedEcManualPdfPage(c),
    }));

    // Surface files attached to the cited articles. Attachments are authored
    // as markdown links (forms as [name](x.pdf), diagrams as ![alt](x.png))
    // in the article body; we parse them so the assistant can pull up the
    // actual files alongside the answer. The frontend renders image
    // attachments inline and PDFs as downloads.
    const citedArticleIds = Array.from(
      new Set(citationSource.map((c) => c.articleId)),
    );
    const attachments: { name: string; url: string }[] = [];
    if (citedArticleIds.length) {
      const articleRows = await timing.measure("attachments", async () => db
        .select({
          id: knowledgeArticlesTable.id,
          body: knowledgeArticlesTable.body,
        })
        .from(knowledgeArticlesTable)
        .where(
          and(
            inArray(knowledgeArticlesTable.id, citedArticleIds),
            eq(knowledgeArticlesTable.organizationId, organizationId),
            knowledgeScopeFilter(ctx),
          ),
        ));
      const seen = new Set<string>();
      const linkPattern = /\[([^\]]+)\]\((\S+?\.(?:pdf|png|jpe?g|webp|gif))\)/gi;
      for (const a of articleRows) {
        for (const m of a.body.matchAll(linkPattern)) {
          const name = m[1]!.trim();
          const url = m[2]!.trim();
          if (!seen.has(url)) {
            seen.add(url);
            attachments.push({ name, url });
          }
        }
      }
    }

    await complete({ answer, citations, attachments },
      recovery.mode === "unresolved" ? "grounding_unresolved" : "grounded");
  } catch (err) {
    req.log?.error({ err }, "Assistant error");
    logOutcome("error");
    if (streaming) {
      event("error", { message: "The assistant is temporarily unavailable. Try again." });
      res.end();
      return;
    }
    res
      .status(502)
      .json({ error: "The assistant is temporarily unavailable. Try again." });
  }
});

// Which report bucket an outcome belongs to. "grounded" answers came from
// documented standards; "aiAssisted" answers were produced by AI (with or
// without web search) because no standard covered the question; "unanswered"
// means the person got no usable answer at all.
function bucketOf(outcome: string): "grounded" | "aiAssisted" | "unanswered" {
  if (outcome === "grounded") return "grounded";
  if (outcome === "web" || outcome === "general_ai") return "aiAssisted";
  return "unanswered";
}

// Owner-only usage report: who is asking, what they ask most, and where the
// playbook failed to answer (documentation gaps).
router.get("/assistant/usage", async (req, res) => {
  const ctx = getOrg(req);
  if (ctx.role !== "owner") {
    res.status(403).json({ error: "Only owners can view the usage report" });
    return;
  }

  const rows = await db
    .select()
    .from(assistantQueriesTable)
    .where(eq(assistantQueriesTable.organizationId, ctx.organizationId))
    .orderBy(desc(assistantQueriesTable.createdAt))
    .limit(5000);

  const totals = { total: rows.length, grounded: 0, aiAssisted: 0, unanswered: 0 };
  for (const r of rows) totals[bucketOf(r.outcome)] += 1;

  // Most common questions, grouped on a normalized form so trivial
  // punctuation/casing differences count as the same question.
  const qMap = new Map<
    string,
    { question: string; count: number; lastAsked: Date; lastOutcome: string }
  >();
  for (const r of rows) {
    const key = r.question.toLowerCase().replace(/[^a-z0-9\s]/g, "").replace(/\s+/g, " ").trim();
    const existing = qMap.get(key);
    if (existing) {
      existing.count += 1;
      if (r.createdAt > existing.lastAsked) {
        existing.lastAsked = r.createdAt;
        existing.question = r.question;
        existing.lastOutcome = r.outcome;
      }
    } else {
      qMap.set(key, {
        question: r.question,
        count: 1,
        lastAsked: r.createdAt,
        lastOutcome: r.outcome,
      });
    }
  }
  const topQuestions = Array.from(qMap.values())
    .sort((a, b) => b.count - a.count || b.lastAsked.getTime() - a.lastAsked.getTime())
    .slice(0, 15)
    .map((q) => ({
      question: q.question,
      count: q.count,
      lastAsked: q.lastAsked.toISOString(),
      lastOutcome: q.lastOutcome,
    }));

  // Most common search terms across all questions (stopwords removed).
  const termCounts = new Map<string, number>();
  for (const r of rows) {
    for (const t of new Set(tokenize(r.question))) {
      termCounts.set(t, (termCounts.get(t) ?? 0) + 1);
    }
  }
  const topTerms = Array.from(termCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 15)
    .map(([term, count]) => ({ term, count }));

  // Per-person usage. Group by stable user id (not display name) so two
  // people who happen to share a name are never merged into one row.
  const userMap = new Map<
    string,
    { name: string; count: number; grounded: number; aiAssisted: number; unanswered: number; lastAsked: Date }
  >();
  for (const r of rows) {
    const key = r.userId != null ? `id:${r.userId}` : `name:${r.userName || "Unknown"}`;
    const entry =
      userMap.get(key) ??
      { name: r.userName || "Unknown", count: 0, grounded: 0, aiAssisted: 0, unanswered: 0, lastAsked: r.createdAt };
    entry.count += 1;
    entry[bucketOf(r.outcome)] += 1;
    if (r.createdAt > entry.lastAsked) {
      entry.lastAsked = r.createdAt;
      if (r.userName) entry.name = r.userName;
    }
    userMap.set(key, entry);
  }
  const perUser = Array.from(userMap.values())
    .sort((a, b) => b.count - a.count)
    .map((u) => ({ ...u, lastAsked: u.lastAsked.toISOString() }));

  // Recent questions the playbook could not answer from documented standards —
  // these are the documentation gaps worth writing up next.
  const recent = rows
    .filter((r) => bucketOf(r.outcome) !== "grounded")
    .slice(0, 25)
    .map((r) => ({
      question: r.question,
      userName: r.userName || "Unknown",
      outcome: r.outcome,
      createdAt: r.createdAt.toISOString(),
    }));

  const performance = rows.filter(r => r.totalMs !== null).slice(0, 50).map(r => ({
    question: r.question, createdAt: r.createdAt.toISOString(),
    retrievalMs: r.retrievalMs ?? 0, generationMs: r.generationMs ?? 0,
    totalMs: r.totalMs ?? 0, firstTextMs: r.firstTextMs,
    documentsRetrieved: r.documentsRetrieved ?? 0, cacheHit: r.cacheHit,
  }));
  res.json({ totals, topQuestions, topTerms, perUser, recent, performance });
});

export default router;
