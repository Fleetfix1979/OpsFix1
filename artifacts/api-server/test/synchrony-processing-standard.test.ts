import assert from "node:assert/strict";
import test from "node:test";
import {
  SYNCHRONY_PROMO_TERMS,
  SYNCHRONY_PROCESSING_STANDARD,
} from "../src/restore/synchronyProcessingStandard";
import { chunkBody } from "../src/lib/knowledgeIngest";

test("Synchrony terms retain the exact owner-provided codes and fees", () => {
  assert.deepEqual(SYNCHRONY_PROMO_TERMS, [
    { months: 6, code: "000", processingFee: "No Fee" },
    { months: 12, code: "002", processingFee: "5%" },
    { months: 18, code: "118", processingFee: "8.54%" },
    { months: 24, code: "124", processingFee: "11.5%" },
  ]);
  assert.equal(SYNCHRONY_PROCESSING_STANDARD.source, "Standard");
  assert.equal(SYNCHRONY_PROCESSING_STANDARD.category, "Operations");
  assert.equal(SYNCHRONY_PROCESSING_STANDARD.groupKey, null);
});

test("the assistant's indexed content retains every mapping and mandatory fee rule", () => {
  const chunks = chunkBody(SYNCHRONY_PROCESSING_STANDARD.body);
  assert.ok(chunks.length > 0);
  const indexed = chunks.map((chunk) => chunk.content).join("\n\n");
  for (const term of SYNCHRONY_PROMO_TERMS) {
    assert.ok(indexed.includes(
      `${term.months}-month term: promo code ${term.code}; admin / processing fee: ${term.processingFee}.`,
    ));
  }
  assert.match(indexed, /longer than 6 months, we must charge the listed processing fee/);
  assert.match(indexed, /6-month term has no processing fee/);
  assert.match(indexed, /Preserve the leading zeros in 000 and 002/);
});
