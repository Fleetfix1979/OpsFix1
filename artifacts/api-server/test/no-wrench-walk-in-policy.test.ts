import assert from "node:assert/strict";
import test from "node:test";
import {
  NO_WRENCH_POLICY,
  correctNoWrenchFaqAnswer,
} from "../src/restore/applyNoWrenchWalkInPolicy.ts";
import { SHOP_FAQ_ARTICLES } from "../src/restore/shopFaqData.ts";
import { rankAssistantChunks } from "../src/lib/assistantRetrieval.ts";

test("no-wrench walk-ins are available now, regardless of technician capacity", () => {
  assert.match(NO_WRENCH_POLICY.body, /now or now/i);
  assert.match(NO_WRENCH_POLICY.body, /throughout the shop day/i);
  assert.match(NO_WRENCH_POLICY.body, /any staff member/i);
  for (const kind of ["visual", "alignment", "code"]) {
    assert.match(NO_WRENCH_POLICY.body, new RegExp(kind, "i"));
  }
  assert.match(NO_WRENCH_POLICY.body, /not.*conditional on technician capacity/i);
});

test("older FAQ answers no longer imply technician-only inspection", () => {
  for (const title of [
    "O'Bryan Auto Repair - Sales Roles",
    "O'Bryan Auto Repair - Service Roles",
    "O'Bryan Auto Repair - Service Strategy",
  ]) {
    const article = SHOP_FAQ_ARTICLES.find((item) => item.title === title);
    assert.ok(article);
    const updated = correctNoWrenchFaqAnswer(title, article.qa[0]!.a);
    assert.notEqual(updated, article.qa[0]!.a);
    assert.match(updated, /any staff member/i);
    assert.match(updated, /technician capacity/i);
  }
});

test("the exact customer question retrieves the company policy ahead of the FAQ", () => {
  const corpus = SHOP_FAQ_ARTICLES.flatMap((article, index) =>
    article.qa.map(({ q, a }) => ({
      articleId: index + 1,
      title: article.title,
      source: "FAQ",
      category: article.category,
      groupKey: null,
      heading: q,
      content: correctNoWrenchFaqAnswer(article.title, a),
    })),
  );
  corpus.push({
    articleId: 100_000,
    title: NO_WRENCH_POLICY.title,
    source: NO_WRENCH_POLICY.source,
    category: NO_WRENCH_POLICY.category,
    groupKey: null,
    heading: "No-wrench walk-in inspection policy: do we take them all day?",
    content: NO_WRENCH_POLICY.body,
  });
  const { top, hasRealMatch } = rankAssistantChunks(
    corpus,
    "WHATS OUR POLICY ON TAKING NO WRENCH INSPECTIONS AT THE SHOP, DO WE TAKE THEM ALL DAY",
    "sales",
  );
  assert.equal(hasRealMatch, true);
  assert.ok(top.some((chunk) => chunk.title === NO_WRENCH_POLICY.title));
});