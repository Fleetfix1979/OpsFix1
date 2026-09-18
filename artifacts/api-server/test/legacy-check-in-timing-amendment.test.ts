import assert from "node:assert/strict";
import test from "node:test";
import { eq } from "drizzle-orm";
import {
  amendLegacyCheckInSteps,
  amendLegacyCheckInTiming,
} from "../src/restore/applyLegacyCheckInTimingAmendment.ts";

const LEGACY_STEP =
  "Waiters: initial action within 15 minutes. Drop-offs: evaluation started within 60 minutes.";
const COMPLETION_STANDARD =
  "Show and Tell: package and present findings within 10 minutes of inspection completion.";
const FULL_ESTIMATE_STANDARD =
  "Drop-Offs (The 2-Hour Clock): provide Next Steps or a Full Estimate within 2 hours.";

test("pure amendment installs the exact waiter and drop-off boundaries", () => {
  const amended = amendLegacyCheckInTiming(LEGACY_STEP);

  assert.match(
    amended,
    /clipboard and keys directly to the assigned technician/,
  );
  assert.match(amended, /tell them Show and Sell is needed within 10-15 minutes/);
  assert.doesNotMatch(amended, /technician must complete Show and Sell/);
  assert.match(amended, /items to Dispatch/);
  assert.match(amended, /notify the shop of the new ticket/);
  assert.match(amended, /ANSWER within 60 minutes/);
  assert.doesNotMatch(amended, /initial action within 15 minutes/);
  assert.doesNotMatch(amended, /evaluation started within 60 minutes/);
});

test("pure amendment is idempotent and leaves unrelated timing standards intact", () => {
  const source = [
    LEGACY_STEP,
    COMPLETION_STANDARD,
    FULL_ESTIMATE_STANDARD,
    "Unrelated owner note: walk-in hose build paths within 15 minutes.",
  ].join("\n");
  const once = amendLegacyCheckInTiming(source);

  assert.equal(amendLegacyCheckInTiming(once), once);
  assert.match(once, new RegExp(COMPLETION_STANDARD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(once, new RegExp(FULL_ESTIMATE_STANDARD.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")));
  assert.match(once, /walk-in hose build paths within 15 minutes/);
  assert.equal(
    amendLegacyCheckInTiming(
      "Waiters: initial action within 15 minutes!",
    ),
    "Waiters: initial action within 15 minutes!",
  );
});

test("article variants and playbook steps use the same narrow transform", () => {
  const article = [
    "Complete and process inspections or critical diagnostics **immediately** to hit the front-counter's **15-minute window**.",
    "Evaluations, inspections, or pressure tests must be actively underway within **60 minutes** of assignment.",
    "Establish critical diagnostic paths for waiters within 15 minutes, then continue.",
    "Also start drop-off DOT safety checks within 60 minutes.",
    COMPLETION_STANDARD,
    FULL_ESTIMATE_STANDARD,
  ].join("\n");
  const amendedArticle = amendLegacyCheckInTiming(article);
  const amendedSteps = amendLegacyCheckInSteps([LEGACY_STEP, "Owner note"]);

  assert.match(amendedArticle, /Show and Sell is needed within 10-15 minutes/);
  assert.match(amendedArticle, /ANSWER within 60 minutes/);
  assert.doesNotMatch(amendedArticle, /actively underway within/);
  assert.doesNotMatch(amendedArticle, /start drop-off DOT safety checks/);
  assert.match(amendedArticle, /within 10 minutes of inspection completion/);
  assert.match(amendedArticle, /Full Estimate within 2 hours/);
  assert.equal(amendedSteps[1], "Owner note");
});

test("database amendment updates article, chunks, and playbook without crossing tenants", async (t) => {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl || /localhost\/opsfix_test/.test(databaseUrl)) {
    t.skip("DATABASE_URL for the development database is required");
    return;
  }

  const {
    db,
    organizationsTable,
    knowledgeArticlesTable,
    knowledgeChunksTable,
    playbooksTable,
  } = await import("@workspace/db");
  const { applyLegacyCheckInTimingAmendmentForOrganization } =
    await import("../src/restore/applyLegacyCheckInTimingAmendment.ts");

  const marker = `legacy-check-in-${Date.now()}-${Math.random()}`;
  const organizationIds: number[] = [];
  try {
    const [targetOrg, otherOrg] = await db
      .insert(organizationsTable)
      .values([
        {
          name: `${marker}-target`,
          domain: `${marker}-target.example`,
          accessStatus: "free_domain",
        },
        {
          name: `${marker}-other`,
          domain: `${marker}-other.example`,
          accessStatus: "free_domain",
        },
      ])
      .returning();
    organizationIds.push(targetOrg!.id, otherOrg!.id);

    const articleBody = [
      "Owner introduction stays exactly as written.",
      "Complete and process inspections or critical diagnostics **immediately** to hit the front-counter's **15-minute window**.",
      "Evaluations, inspections, or pressure tests must be actively underway within **60 minutes** of assignment.",
      COMPLETION_STANDARD,
      FULL_ESTIMATE_STANDARD,
    ].join("\n");
    const [targetArticle, linkedMirrorArticle, otherArticle] = await db
      .insert(knowledgeArticlesTable)
      .values([
        {
          organizationId: targetOrg!.id,
          title: "Technician Master Operational Playbook",
          source: "Owner source",
          category: "Owner category",
          groupKey: "owner-scope",
          summary: "Owner summary",
          body: articleBody,
        },
        {
          organizationId: targetOrg!.id,
          title: "Differently Titled Linked Knowledge Mirror",
          source: "Mirrored source",
          category: "Mirrored category",
          groupKey: "mirrored-scope",
          summary: "Mirrored summary",
          body: LEGACY_STEP,
        },
        {
          organizationId: otherOrg!.id,
          title: "Technician Master Operational Playbook",
          source: "Other source",
          category: "Other category",
          groupKey: "other-scope",
          summary: "Other summary",
          body: articleBody,
        },
      ])
      .returning();

    const [matchingChunk, unrelatedChunk, linkedMirrorChunk, otherChunk] = await db
      .insert(knowledgeChunksTable)
      .values([
        {
          organizationId: targetOrg!.id,
          articleId: targetArticle!.id,
          heading: "Clipboard & Magnetic Wall Board Timelines",
          content: articleBody,
          ordinal: 7,
        },
        {
          organizationId: targetOrg!.id,
          articleId: targetArticle!.id,
          heading: "Owner heading",
          content: "Unrelated owner chunk.",
          ordinal: 8,
        },
        {
          organizationId: targetOrg!.id,
          articleId: linkedMirrorArticle!.id,
          heading: "Mirrored heading",
          content: LEGACY_STEP,
          ordinal: 3,
        },
        {
          organizationId: otherOrg!.id,
          articleId: otherArticle!.id,
          heading: "Other tenant heading",
          content: articleBody,
          ordinal: 7,
        },
      ])
      .returning();

    const playbookSteps = [
      LEGACY_STEP,
      COMPLETION_STANDARD,
      FULL_ESTIMATE_STANDARD,
      "Owner-authored final step.",
    ];
    const [targetPlaybook, otherPlaybook] = await db
      .insert(playbooksTable)
      .values([
        {
          organizationId: targetOrg!.id,
          title: "Service Advisor: Rules of Engagement & Workflow",
          category: "Owner category",
          description: "Owner description",
          steps: playbookSteps,
          owner: "Owner name",
          videoUrl: "https://example.com/owner-video",
          groupKey: "owner-scope",
          knowledgeArticleId: linkedMirrorArticle!.id,
        },
        {
          organizationId: otherOrg!.id,
          title: "Service Advisor: Rules of Engagement & Workflow",
          category: "Other category",
          description: "Other description",
          steps: playbookSteps,
          owner: "Other owner",
          groupKey: "other-scope",
        },
      ])
      .returning();

    assert.deepEqual(
      await applyLegacyCheckInTimingAmendmentForOrganization(targetOrg!.id),
      { articlesUpdated: 2, chunksUpdated: 2, playbooksUpdated: 1 },
    );
    assert.deepEqual(
      await applyLegacyCheckInTimingAmendmentForOrganization(targetOrg!.id),
      { articlesUpdated: 0, chunksUpdated: 0, playbooksUpdated: 0 },
    );

    const [savedArticle] = await db
      .select()
      .from(knowledgeArticlesTable)
      .where(eq(knowledgeArticlesTable.id, targetArticle!.id));
    assert.equal(savedArticle!.id, targetArticle!.id);
    assert.equal(savedArticle!.source, "Owner source");
    assert.equal(savedArticle!.category, "Owner category");
    assert.equal(savedArticle!.groupKey, "owner-scope");
    assert.equal(savedArticle!.summary, "Owner summary");
    assert.match(savedArticle!.body, /Owner introduction stays exactly as written/);
    assert.match(savedArticle!.body, /Show and Sell is needed within 10-15 minutes/);
    assert.match(savedArticle!.body, /ANSWER within 60 minutes/);
    assert.match(savedArticle!.body, /within 10 minutes of inspection completion/);
    assert.match(savedArticle!.body, /Full Estimate within 2 hours/);

    const [
      savedLinkedMirrorArticle,
      savedMatchingChunk,
      savedUnrelatedChunk,
      savedLinkedMirrorChunk,
    ] = await Promise.all([
      db
        .select()
        .from(knowledgeArticlesTable)
        .where(eq(knowledgeArticlesTable.id, linkedMirrorArticle!.id))
        .then((rows) => rows[0]),
      db
        .select()
        .from(knowledgeChunksTable)
        .where(eq(knowledgeChunksTable.id, matchingChunk!.id))
        .then((rows) => rows[0]),
      db
        .select()
        .from(knowledgeChunksTable)
        .where(eq(knowledgeChunksTable.id, unrelatedChunk!.id))
        .then((rows) => rows[0]),
      db
        .select()
        .from(knowledgeChunksTable)
        .where(eq(knowledgeChunksTable.id, linkedMirrorChunk!.id))
        .then((rows) => rows[0]),
    ]);
    assert.equal(
      savedLinkedMirrorArticle!.title,
      "Differently Titled Linked Knowledge Mirror",
    );
    assert.match(
      savedLinkedMirrorArticle!.body,
      /tell them Show and Sell is needed within 10-15 minutes/,
    );
    assert.match(savedLinkedMirrorArticle!.body, /ANSWER within 60 minutes/);
    assert.equal(savedMatchingChunk!.heading, matchingChunk!.heading);
    assert.equal(savedMatchingChunk!.ordinal, 7);
    assert.match(savedMatchingChunk!.content, /Show and Sell is needed within 10-15 minutes/);
    assert.match(savedMatchingChunk!.content, /ANSWER within 60 minutes/);
    assert.equal(savedUnrelatedChunk!.content, "Unrelated owner chunk.");
    assert.equal(savedLinkedMirrorChunk!.heading, "Mirrored heading");
    assert.match(
      savedLinkedMirrorChunk!.content,
      /tell them Show and Sell is needed within 10-15 minutes/,
    );

    const [savedPlaybook] = await db
      .select()
      .from(playbooksTable)
      .where(eq(playbooksTable.id, targetPlaybook!.id));
    assert.equal(savedPlaybook!.description, "Owner description");
    assert.equal(savedPlaybook!.owner, "Owner name");
    assert.equal(savedPlaybook!.videoUrl, "https://example.com/owner-video");
    assert.equal(savedPlaybook!.groupKey, "owner-scope");
    assert.match(
      savedPlaybook!.steps[0]!,
      /tell them Show and Sell is needed within 10-15 minutes/,
    );
    assert.equal(savedPlaybook!.knowledgeArticleId, linkedMirrorArticle!.id);
    assert.match(savedPlaybook!.steps[0]!, /ANSWER within 60 minutes/);
    assert.equal(savedPlaybook!.steps[1], COMPLETION_STANDARD);
    assert.equal(savedPlaybook!.steps[2], FULL_ESTIMATE_STANDARD);
    assert.equal(savedPlaybook!.steps[3], "Owner-authored final step.");

    const [untouchedArticle, untouchedChunk, untouchedPlaybook] = await Promise.all([
      db
        .select()
        .from(knowledgeArticlesTable)
        .where(eq(knowledgeArticlesTable.id, otherArticle!.id))
        .then((rows) => rows[0]),
      db
        .select()
        .from(knowledgeChunksTable)
        .where(eq(knowledgeChunksTable.id, otherChunk!.id))
        .then((rows) => rows[0]),
      db
        .select()
        .from(playbooksTable)
        .where(eq(playbooksTable.id, otherPlaybook!.id))
        .then((rows) => rows[0]),
    ]);
    assert.equal(untouchedArticle!.body, articleBody);
    assert.equal(untouchedChunk!.content, articleBody);
    assert.equal(untouchedChunk!.heading, "Other tenant heading");
    assert.deepEqual(untouchedPlaybook!.steps, playbookSteps);
  } finally {
    for (const organizationId of organizationIds) {
      await db
        .delete(organizationsTable)
        .where(eq(organizationsTable.id, organizationId));
    }
  }
});