import assert from "node:assert/strict";
import test from "node:test";
import { exactIntentMatch, recoverGroundedAnswer, sourceEvidence, strongestMatch } from "../src/lib/assistantGrounding";
import type { ScoredChunk } from "../src/lib/assistantRetrieval";

const question = "how do i complete my time sheet";
const source: ScoredChunk = {
  articleId: 342, title: "Time Clock & Time Sheet", source: "Playbook",
  category: "Operations", groupKey: null, heading: "", score: 13.2, termScore: 13.2,
  content: "Complete your time sheet in HireFix. Submit by 5:30 PM.\n11. SEARCH TERMS — time sheet, how do i complete my time sheet, missed punch.",
};

test("exact intent uses authored alias boundaries, not incidental text", () => {
  assert.ok(exactIntentMatch(question, source));
  assert.ok(exactIntentMatch(` ${question.toUpperCase()}? `, source));
  assert.equal(exactIntentMatch("time", source), false);
  assert.equal(exactIntentMatch(question, { ...source, content: `Someone once asked ${question}.` }), false);
  assert.equal(strongestMatch(question, [source, { ...source, articleId: 999 }]), null,
    "conflicting authored aliases must not select an arbitrary policy");
});

test("false sentinel retries a single strong source and accepts validated citations", async () => {
  const calls: boolean[] = [];
  const recovered = await recoverGroundedAnswer(question, [source], async (sources, retry) => {
    calls.push(retry);
    assert.equal(sources[0]?.articleId, 342);
    return retry ? "Complete your time sheet in HireFix [1]." : "NOT_COVERED";
  });
  assert.deepEqual(calls, [false, true]);
  assert.equal(recovered.mode, "recovered");
  assert.deepEqual(recovered.references, [1]);
});

test("exact intent survives sentinel, citation failure and provider failure with a verbatim cited excerpt", async () => {
  for (const answer of ["NOT_COVERED", "No citations.", "Unsupported [999].", null]) {
    const result = await recoverGroundedAnswer(question, [source], async () => {
      if (answer === null) throw new Error("provider failed");
      return answer;
    });
    assert.equal(result.mode, "verbatim");
    assert.ok(result.answer.endsWith(source.content));
    assert.match(result.answer, /verbatim source excerpt.*\[1\]/);
    assert.deepEqual(result.references, [1]);
    assert.doesNotMatch(result.answer, /we have no standard/);
  }
});

test("a lexical strong match without exact intent serves a cited verbatim excerpt", async () => {
  const result = await recoverGroundedAnswer(question, [{ ...source, content: "Complete your time sheet in HireFix." }],
    async () => "NOT_COVERED");
  assert.equal(result.mode, "verbatim");
  assert.match(result.answer, /verbatim source excerpt/);
  assert.deepEqual(result.references, [1]);
});

test("strong heading evidence binds generation even for paraphrases and cited false negatives", async () => {
  for (const output of ["NOT_COVERED", "No documented company standard [1].",
    "We don't have a documented company standard [1].",
    "I couldn't find a company standard [1].",
    "General AI guidance [1].", "Read https://example.com [1].", null]) {
    const match = { ...source, heading: "Employee markup on parts", headingScore: 30,
      content: "Employee parts markup is 35%." };
    const result = await recoverGroundedAnswer("employee parts markup", [match], async () => {
      if (output === null) throw new Error("offline");
      return output;
    });
    assert.equal(result.mode, "verbatim");
    assert.ok(result.answer.endsWith(match.content));
    assert.deepEqual(result.references, [1]);
  }
});

test("incidental overlap cannot force a source excerpt or a citation", async () => {
  const result = await recoverGroundedAnswer(question, [{
    ...source, title: "Time off", content: "The notice sheet lists closing time.",
  }], async () => "NOT_COVERED");
  assert.equal(result.mode, "fallback");
  assert.deepEqual(result.references, []);
});

test("source fingerprints detect content and metadata changes without exposing text", () => {
  const original = sourceEvidence([source]);
  assert.equal(original[0]?.fingerprint.length, 64);
  assert.notDeepEqual(original, sourceEvidence([{ ...source, content: source.content + " Updated." }]));
  assert.notDeepEqual(original, sourceEvidence([{ ...source, source: "Updated" }]));
  assert.equal("content" in original[0]!, false);
});
