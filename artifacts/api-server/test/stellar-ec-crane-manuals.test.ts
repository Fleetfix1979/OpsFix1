import assert from "node:assert/strict";
import test from "node:test";
import { STELLAR_EC_MANUALS } from "../src/restore/applyStellarEcCraneManuals.ts";
import { rankAssistantChunks } from "../src/lib/assistantRetrieval.ts";

test("all three EC references are distinct and link to their complete PDFs", () => {
  assert.equal(STELLAR_EC_MANUALS.length, 3);
  assert.equal(new Set(STELLAR_EC_MANUALS.map((a) => a.title)).size, 3);
  const pdfs = STELLAR_EC_MANUALS.map((a) =>
    a.body.match(/\[Open the complete [^\]]+\]\((manuals\/[^)]+\.pdf)\)/)?.[1],
  );
  assert.equal(new Set(pdfs).size, 3);
  for (const article of STELLAR_EC_MANUALS) {
    assert.match(article.title, /2018 Ford F-550/);
    assert.match(article.body, /verify|confirm/i);
    assert.match(article.body, /model/i);
  }
  assert.match(STELLAR_EC_MANUALS[1]!.body, /different model from the older Stellar 3200/);
  assert.match(STELLAR_EC_MANUALS[0]!.body, /PN 125131, Rev\. 1/);
});

test("2018 truck, EC3200, and crane symptom queries find the supplied documents", () => {
  const corpus = STELLAR_EC_MANUALS.flatMap((article, articleId) =>
    article.body.split(/\n(?=## )/).map((content) => ({
      articleId,
      title: article.title,
      source: article.source,
      category: article.category,
      groupKey: article.groupKey,
      heading: `${article.title} — ${content.match(/^## (.+)/)?.[1] ?? "Reference"}`,
      content,
    })),
  );
  for (const question of [
    "Where is the troubleshooting manual for the crane on the 2018 Ford F550?",
    "The 2018 F550 EC3200 crane remote works but the hydraulic pump won't start",
    "Which EC series manual covers radio remote and rotation gear bearing maintenance?",
  ]) {
    const { hasRealMatch, top } = rankAssistantChunks(corpus, question);
    assert.equal(hasRealMatch, true, question);
    assert.ok(top.some((chunk) => chunk.termScore > 0), question);
  }
});