import { Router, type IRouter } from "express";
import {
  db,
  knowledgeArticlesTable,
  assistantQueriesTable,
  type AssistantTurn,
} from "@workspace/db";
import { eq, and, inArray, desc, ne } from "drizzle-orm";
import { AskAssistantBody } from "@workspace/api-zod";
import { getOrg } from "../middlewares/tenancy";
import { findVisibleKnowledgeArticle, knowledgeScopeFilter } from "../lib/knowledgeAccess";
import { isReferentialQuestion, tokenize, type ScoredChunk } from "../lib/assistantRetrieval";
import { buildGroundedMessages } from "../lib/assistantAnswerContract";
import { GROUNDING_VERSION, recoverGroundedAnswer, sourceEvidence } from "../lib/assistantGrounding";
import { AssistantTiming } from "../lib/assistantTiming";
import { retrieveAssistantCandidates, retrieveAssistantDocuments } from "../lib/assistantSearch";
import {
  planNarrowing,
  shouldNarrow,
  verbatimResult,
  type NarrowingPlan,
} from "../lib/assistantNarrowing";
import { loadAssistantSession, answerCacheKey, getCachedAnswer, saveAssistantTurn, cacheAssistantAnswer } from "../lib/assistantSession";
import { generateAssistantText, withConversation, retrievalQuestionFor, assistantReasoningEffort } from "../lib/assistantGeneration";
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
  const { question, groupKey, narrowing } = AskAssistantBody.parse(req.body);
  const timing = new AssistantTiming();
  const streaming = req.get("accept")?.includes("text/event-stream") ?? false;
  let documentsRetrieved = 0;
  let cacheHit = false;
  let cacheStatus = "not_checked";
  let fallbackReason: string | null = null;
  let groundingMode = "pending";
  let evidence: ReturnType<typeof sourceEvidence> = [];
  let logged = false;
  // Narrowing steps log a descriptive record (root question + step detail)
  // instead of the raw follow-up label, so the usage log shows the flow.
  let logQuestion = question;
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

  // Await miss logging before telling staff it has been logged for the owner.
  const logOutcome = async (outcome: string) => {
    answerOutcome = outcome;
    if (logged) return;
    logged = true;
    const snapshot = timing.snapshot();
      try {
        await db.insert(assistantQueriesTable).values({
          organizationId,
          userId,
          userName: name ?? "",
          question: logQuestion,
          outcome,
          retrievalMs: snapshot.stagesMs.retrieval ?? 0,
          generationMs: snapshot.stagesMs.groundedGeneration ?? 0,
          totalMs: snapshot.totalMs,
          firstTextMs: snapshot.firstTextMs,
          documentsRetrieved, cacheHit,
        });
      } catch (err) {
        req.log?.error({ err }, "Assistant usage log failed");
        if (outcome === "not_in_playbook") throw err;
      }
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
    if (outcome === "not_in_playbook") {
      try { await logOutcome(outcome); }
      catch {
        if (streaming) {
          event("error", { message: "The question could not be logged. Please try again." });
          res.end();
        } else res.status(503).json({ error: "The question could not be logged. Please try again." });
        return;
      }
    }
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
    // Narrowing turns are never cached: their result depends on the flow
    // state, not just on the question text.
    if (!cacheHit && !narrowing) {
      try { await cacheAssistantAnswer(ctx, cacheKey, session.version, result, outcome); }
      catch (err) { req.log?.error({ err }, "Assistant answer cache write failed"); }
    }
    try {
      await logOutcome(outcome);
    } catch {
      if (streaming) {
        event("error", { message: "The question could not be logged. Please try again." });
        res.end();
      } else res.status(503).json({ error: "The question could not be logged. Please try again." });
      return;
    }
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
    const cached = narrowing
      ? null
      : await timing.measure("retrieval", () => getCachedAnswer(cacheKey, session.version));
    cacheStatus = narrowing ? "narrowing_skip" : cached ? "hit" : "miss";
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

  // No external or general-AI path: insufficient coverage is a logged miss.
  const respondUnanswered = async (reason: string) => {
    fallbackReason = reason;
    groundingMode = "not_in_playbook";
    event("reset", { aiAssisted: false });
    req.log?.info({ reason, groundingVersion: GROUNDING_VERSION, sources: evidence, cacheStatus }, "Assistant Playbook miss");
    await complete({
      answer: "## Not in your Playbook\n\nYour question has been logged for the owner. Ask George through the Help button or ask your manager.",
      citations: [], attachments: [],
    }, "not_in_playbook");
  };

  // Files authored as markdown links in an article body (forms as
  // [name](x.pdf), diagrams as ![alt](x.png)), surfaced alongside an answer.
  const attachmentsFor = (articleRows: { body: string }[]) => {
    const attachments: { name: string; url: string }[] = [];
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
    return attachments;
  };

  // Terminal narrowing step: serve the picked entry itself, word-for-word.
  // No generation runs on this path, so the text cannot be rewritten.
  const serveVerbatim = async (articleId: number, rootQuestion: string, path: string[]) => {
    const rows = await timing.measure("retrieval", async () => db
      .select({
        id: knowledgeArticlesTable.id,
        title: knowledgeArticlesTable.title,
        source: knowledgeArticlesTable.source,
        body: knowledgeArticlesTable.body,
        groupKey: knowledgeArticlesTable.groupKey,
      })
      .from(knowledgeArticlesTable)
      .where(
        and(
          eq(knowledgeArticlesTable.id, articleId),
          eq(knowledgeArticlesTable.organizationId, organizationId),
          knowledgeScopeFilter(ctx),
        ),
      ));
    const article = findVisibleKnowledgeArticle(ctx, rows);
    if (!article) {
      await respondUnanswered("narrowing_entry_unavailable");
      return;
    }
    groundingMode = "narrowing_verbatim";
    logQuestion = `${rootQuestion} [narrowing: opened "${article.title}" (#${article.id}) after ${path.length} step(s)]`;
    req.log?.info(
      { narrowing: { rootQuestion, depth: path.length, pickArticleId: article.id } },
      "Assistant narrowing step",
    );
    event("reset", { aiAssisted: false });
    await complete(
      verbatimResult({ ...article, attachments: attachmentsFor([article]) }),
      "grounded",
    );
  };

  // One narrowing step: a clarifying question with tappable choices, or a
  // short title list. Logged as its own usage row (outcome "narrowing") with
  // the choices offered, so the daily review shows where staff get stuck.
  const respondNarrowing = async (rootQuestion: string, plan: NarrowingPlan, path: string[]) => {
    if (plan.kind === "entry") {
      await serveVerbatim(plan.entry.articleId, rootQuestion, path);
      return;
    }
    groundingMode = "narrowing";
    const isList = plan.kind === "list";
    const questionLine = isList ? "Tap the one you need:" : plan.question;
    const choices = isList
      ? plan.entries.map((e) => ({ key: `article:${e.articleId}`, label: e.title, count: 1 }))
      : plan.choices;
    logQuestion = `${rootQuestion} [narrowing step ${path.length + 1}: offered ${choices.map((c) => c.label).join(" | ")}]`;
    req.log?.info(
      { narrowing: { rootQuestion, depth: path.length, question: questionLine, choices, remaining: plan.remaining } },
      "Assistant narrowing step",
    );
    event("reset", { aiAssisted: false });
    await complete({
      answer: questionLine,
      citations: [],
      attachments: [],
      narrowing: {
        rootQuestion,
        question: questionLine,
        choices,
        path: [...path],
        depth: path.length,
        remaining: plan.remaining,
      },
    }, "narrowing");
  };

  // Narrowing continuation: the client echoes the root question, the choice
  // keys picked so far, and (from a title list) the tapped entry. Candidates
  // are recomputed from the root question on every step — the flow is
  // stateless and always reflects the current, access-scoped corpus.
  if (narrowing) {
    const rootQuestion = narrowing.rootQuestion.slice(0, 500);
    const path = narrowing.path.slice(0, 3);
    const candidates = await timing.measure("retrieval", () =>
      retrieveAssistantCandidates(ctx, rootQuestion, groupKey));
    documentsRetrieved = candidates.length;
    if (
      narrowing.pickArticleId != null &&
      candidates.some((c) => c.articleId === narrowing.pickArticleId)
    ) {
      await serveVerbatim(narrowing.pickArticleId, rootQuestion, path);
      return;
    }
    const plan = planNarrowing(rootQuestion, candidates, path);
    if (!plan) {
      await respondUnanswered("narrowing_no_match");
      return;
    }
    await respondNarrowing(rootQuestion, plan, path);
    return;
  }

  // Fresh broad or short questions enter the narrowing flow instead of
  // flooding the answer path or dead-ending in the coverage check.
  // Referential follow-ups ("and for techs?") keep the conversational path.
  if (hasRealMatch && !isReferentialQuestion(question)) {
    const candidates = await timing.measure("retrieval", () =>
      retrieveAssistantCandidates(ctx, question, groupKey));
    if (shouldNarrow(question, candidates)) {
      const plan = planNarrowing(question, candidates, []);
      if (plan) {
        await respondNarrowing(question, plan, []);
        return;
      }
    }
  }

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
    let attachments: { name: string; url: string }[] = [];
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
      attachments = attachmentsFor(articleRows);
    }

    await complete({ answer, citations, attachments }, "grounded");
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

  // Narrowing steps share the query log as step telemetry (outcome
  // "narrowing", with the flow record in the question field). They are not
  // questions, so the statistics below exclude them; the daily report still
  // lists them so the owner can see where staff get stuck.
  const rows = await db
    .select()
    .from(assistantQueriesTable)
    .where(
      and(
        eq(assistantQueriesTable.organizationId, ctx.organizationId),
        ne(assistantQueriesTable.outcome, "narrowing"),
      ),
    )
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
    .filter((r) => r.outcome === "not_in_playbook")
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
