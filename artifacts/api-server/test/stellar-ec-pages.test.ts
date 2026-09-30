import assert from "node:assert/strict";
import test from "node:test";
import { rankAssistantChunks } from "../src/lib/assistantRetrieval";
import { STELLAR_EC_MANUALS, expandedEcArticle, sectionChunks } from "../src/restore/applyStellarEcCraneManuals";

test("each supplied PDF has its own indexed pages, printed-page citations and original link", () => {
  for (const [index, original] of STELLAR_EC_MANUALS.entries()) {
    const { article, chunks } = expandedEcArticle(index);
    assert.equal(article.title, original.title);
    assert.ok(article.body.startsWith(original.body));
    assert.ok(chunks.length > sectionChunks(original).length + 12);
    assert.match(article.body, /## Printed page 1 —/);
    assert.match(article.body, /View original PDF page.*#page=/);
    assert.ok(chunks.some(({ heading, content }) =>
      heading.includes("printed page 1") && content.includes("Printed page 1 (PDF page")));
  }
});

test("specific manually working pump / unresponsive remote symptom retrieves PN 125131 printed page 5", () => {
  const rows = STELLAR_EC_MANUALS.flatMap((base, index) =>
    expandedEcArticle(index).chunks.map((chunk) => ({
      ...chunk, articleId: index + 1, title: base.title, source: base.source,
      category: base.category, groupKey: null,
    })));
  const { top, hasRealMatch } = rankAssistantChunks(rows,
    "EC crane hydraulic pump motor operates manually not remotely: receiver orange light flashing red, pin 6 power and pin 7 ground?", null);
  assert.equal(hasRealMatch, true);
  assert.ok(top.some((chunk) => chunk.title === STELLAR_EC_MANUALS[0]!.title
    && chunk.heading.includes("printed page 5")
    && chunk.content.includes("Pin 6") && chunk.content.includes("Pin 7")));
  assert.ok(top.findIndex((chunk) => chunk.heading.includes("printed page 5")) < 5);
  // Tenant filter is performed by the DB query before ranking, not via score.
  const otherTenantRows = rows.filter((row) => row.articleId !== 1);
  assert.ok(!rankAssistantChunks(otherTenantRows, "Pin 6 of black receiver plug", null)
    .top.some((chunk) => chunk.title === STELLAR_EC_MANUALS[0]!.title));
});