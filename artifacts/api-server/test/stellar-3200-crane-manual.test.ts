import assert from "node:assert/strict";
import test from "node:test";
import {
  STELLAR_3200_CRANE_MANUAL,
  STELLAR_3200_MANUAL_CHUNKS,
  STELLAR_SUPPORT_CONTACTS,
} from "../src/restore/applyStellar3200CraneManual.ts";
import { rankAssistantChunks } from "../src/lib/assistantRetrieval.ts";

test("truck repair questions retrieve the manual, its pages, and original PDF", () => {
  assert.match(STELLAR_3200_CRANE_MANUAL.body, /manuals\/stellar-3200-crane-manual-1998\.pdf/);
  assert.match(STELLAR_3200_CRANE_MANUAL.body, /does not identify the truck/);
  assert.equal(STELLAR_3200_MANUAL_CHUNKS.length, 5);
  const corpus = STELLAR_3200_MANUAL_CHUNKS.map((chunk) => ({
    articleId: 1,
    title: STELLAR_3200_CRANE_MANUAL.title,
    source: STELLAR_3200_CRANE_MANUAL.source,
    category: STELLAR_3200_CRANE_MANUAL.category,
    groupKey: STELLAR_3200_CRANE_MANUAL.groupKey,
    ...chunk,
  }));
  for (const question of [
    "Where is the repair manual for the crane on our 2001 F550 service truck?",
    "How do I find the hydraulic kit schematic for the Stellar 3200 crane?",
    "Where is the wiring diagram for the crane control kit?",
  ]) {
    const { hasRealMatch, top } = rankAssistantChunks(corpus, question);
    assert.equal(hasRealMatch, true, question);
    assert.ok(top.some((chunk) => chunk.termScore > 0), question);
  }
});

test("Stellar support routes are saved with the user-supplied addresses and extensions", () => {
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /Technical questions by email: csr@stellarindustries\.com/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /Parts inquiries and parts orders by email: parts@stellarindustries\.com/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /800-321-3741/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /Technical Support: extension 4747/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /Warranty: extension 4746/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /Parts: extension 4748/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /Frank Marshall[\s\S]*Technical Training Specialist/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /190 State Street \/ PO Box 169 \/ Garner, IA 50438/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /1-800-321-3741, extension 4564/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /www\.stellarindustries\.com/);
  assert.match(STELLAR_SUPPORT_CONTACTS.body, /historical numbers printed/);
});