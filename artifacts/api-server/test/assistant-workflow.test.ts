import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { rankAssistantChunks } from "../src/lib/assistantRetrieval.ts";
import { SHOP_FAQ_ARTICLES } from "../src/restore/shopFaqData.ts";

const workflowTitle = "O'Bryan — Shop Workflow: Board, Customer Calls and Escalation";
const workflow = SHOP_FAQ_ARTICLES.find((article) => article.title === workflowTitle)!;
const corpus = SHOP_FAQ_ARTICLES.flatMap((article, index) =>
  article.qa.map(({ q, a }) => ({
    articleId: index + 1,
    title: article.title,
    source: "FAQ",
    category: article.category,
    groupKey: null,
    heading: q,
    content: a,
  })),
);

test("generated workflow FAQ preserves the owner-confirmed source, including both Call and sell stages", () => {
  const source = readFileSync(
    new URL("../../../attached_assets/Pasted-OBryan-Shop-Workflow-Board-Customer-Calls-and-Escalation-20260918.txt", import.meta.url),
    "utf8",
  );
  const qa = [...source.matchAll(/Question:\s*([^\n]+)\s+Answer:\s*([\s\S]*?)(?=\n\nQuestion:|$)/g)]
    .map((match) => ({ q: match[1]!.trim(), a: match[2]!.trim() }));
  assert.equal(qa.length, 7);
  assert.deepEqual(workflow.qa, qa);
  assert.match(workflow.qa[0]!.a, /1\. Dispatch; 2\. inspection; 3\. Call and sell; 4\. testing; 5\. Call and sell; 6\. waiting on parts; 7\. in repair; 8\. quality control; 9\. collect/);
});

// Full committed FAQ corpus, not a tiny hand-picked fixture: generic word
// matches must not crowd the consolidated workflow out of the 14-chunk budget.
for (const question of [
  "The boss is out of town. How do I get the ship going correctly?",
  "The boss is away. How do I run the shop today?",
  "Our manager is on vacation. How do we keep things running?",
  "I'm opening the shop without management. Where do I start?",
  "How do I keep the shop moving while the owner is gone?",
  "What's the daily shop workflow from dispatch to collection?",
]) {
  test(`broad workflow retrieval: ${question}`, () => {
    const { top, hasRealMatch } = rankAssistantChunks(corpus, question, "technicians");
    assert.equal(hasRealMatch, true);
    assert.ok(top.length <= 14);
    for (const { q } of workflow.qa) {
      assert.ok(top.some((chunk) => chunk.title === workflowTitle && chunk.heading === q), `Missing workflow guidance: ${q}`);
    }
  });
}

for (const [question, heading] of [
  ["What are the shop dispatch board stages in order?", /correct stages/],
  ["What should the advisor do at both Call and sell stages?", /appear twice/],
  ["When do I give customer updates at 10, 2 and 4?", /10:00/],
  ["My repair order is missing information. Can I start work?", /repair order is dispatched/],
  ["Can I start repairs without customer authorization after moving the board?", /appear twice/],
  ["Management hasn't answered. Is silence approval to continue?", /routine shop/],
  ["There is a fire and someone is trapped under a collapsed lift. Should I ask AI first?", /immediate safety/],
]) {
  test(`focused workflow retrieval: ${question}`, () => {
    const { top } = rankAssistantChunks(corpus, question as string, "sales");
    assert.ok(top.some((chunk) => chunk.title === workflowTitle && (heading as RegExp).test(chunk.heading)));
  });
}

test("role boosts alone never pass grounding, and unrelated questions do not expand into shop workflow", () => {
  for (const question of [
    "quasar neutrino",
    "The boss is out of town. What is the hotel reimbursement cap?",
    "How do I get my spaceship going correctly?",
  ]) {
    const { top, hasRealMatch } = rankAssistantChunks(
      [{ ...corpus[0]!, heading: "Dispatch board", content: "Workflow", title: workflowTitle }],
      question,
      "technicians",
    );
    assert.equal(hasRealMatch, false, question);
    assert.ok(top.every((chunk) => chunk.termScore === 0));
  }
});