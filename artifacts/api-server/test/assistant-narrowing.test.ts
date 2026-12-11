import assert from "node:assert/strict";
import test from "node:test";
import {
  applyNarrowingPath,
  planNarrowing,
  shouldNarrow,
  verbatimResult,
  type NarrowingCandidate,
} from "../src/lib/assistantNarrowing.ts";

function candidate(
  articleId: number,
  title: string,
  category = "Front Office",
  score = 1,
): NarrowingCandidate {
  return { articleId, title, source: "Playbook", category, groupKey: null, score };
}

// The script family as it exists in the library: one broad word, many entries.
const scriptSet = [
  candidate(357, "Anytime Script — Incoming Calls"),
  candidate(360, "What Makes You Think — Qualification & Second-Look Script"),
  candidate(312, "Status-Update Script"),
  candidate(313, "Covering Update Calls Script"),
  candidate(351, "Rebuttal Scripts for the Front Counter"),
  candidate(359, "Sales Training Notes: How to Set an Appointment"),
  candidate(356, "Customer-Supplied Parts — Curb Selling Script"),
];

const penskeSet = [
  candidate(186, "O'Bryan — Penske Late-Night Additions", "Operations", 3),
  candidate(187, "Penske Road Service: Arrival, Parts & Towing", "Operations", 3),
  candidate(188, "O'Bryan — Penske Invoice Disputes", "Operations", 3),
  candidate(211, "Penske Fleet Maintenance Follow-Up", "Operations", 2),
  candidate(349, "Penske RO — Close Out & Get Paid", "Operations", 2),
  candidate(205, "Service Call On-Location Updates & Close-Out", "Operations", 1),
];

/** Walk the flow the way a person taps: always pick the offered choice whose
 * branch contains the target entry, until a list or the entry itself shows. */
function walkTo(
  rootQuestion: string,
  candidates: NarrowingCandidate[],
  targetId: number,
): NarrowingCandidate | null {
  let path: string[] = [];
  for (let step = 0; step < 6; step++) {
    const plan = planNarrowing(rootQuestion, candidates, path);
    assert.ok(plan, "plan must exist while candidates remain");
    if (plan.kind === "entry") return plan.entry.articleId === targetId ? plan.entry : null;
    if (plan.kind === "list") {
      return plan.entries.find((e) => e.articleId === targetId) ?? null;
    }
    const narrowed = applyNarrowingPath(candidates, path);
    const next = plan.choices.find((choice) =>
      applyNarrowingPath(narrowed, [choice.key]).some((e) => e.articleId === targetId),
    );
    assert.ok(next, `a choice must lead toward entry ${targetId}`);
    path = [...path, next.key];
  }
  return null;
}

test("broad one-word query 'script' enters narrowing instead of flooding", () => {
  assert.equal(shouldNarrow("script", scriptSet), true);
  const plan = planNarrowing("script", scriptSet, []);
  assert.ok(plan);
  assert.equal(plan.kind, "choices");
  if (plan.kind === "choices") {
    assert.equal(plan.question, "What kind of script do you mean?");
    assert.ok(plan.choices.length >= 2 && plan.choices.length <= 5);
    for (const choice of plan.choices) {
      assert.ok(choice.count >= 2 && choice.count < scriptSet.length, choice.label);
    }
  }
});

test("narrowing walk reaches the Anytime Script and the qualification script", () => {
  assert.equal(walkTo("script", scriptSet, 357)?.articleId, 357);
  assert.equal(walkTo("script", scriptSet, 360)?.articleId, 360);
});

test("one-word query 'Penske' narrows and the road-service entry is reachable", () => {
  assert.equal(shouldNarrow("penske", penskeSet), true);
  assert.equal(walkTo("penske", penskeSet, 187)?.articleId, 187);
});

test("specific question with a dominant match keeps the direct answer", () => {
  const scored = penskeSet.map((c) =>
    c.articleId === 187 ? { ...c, score: 10 } : { ...c, score: 2 },
  );
  assert.equal(shouldNarrow("what are the penske contract rates", scored), false);
});

test("specific question whose words all appear in one title keeps the direct answer", () => {
  assert.equal(shouldNarrow("penske invoice disputes", penskeSet), false);
});

test("specific question with few matches keeps the direct answer", () => {
  assert.equal(shouldNarrow("how do i process a roadsync credit card payment", penskeSet.slice(0, 3)), false);
});

test("single match for a short query serves that entry verbatim ('fuel' -> PEX)", () => {
  const pex = candidate(367, "PEX Fuel Cards — Funds and Receipts", "Operations");
  assert.equal(shouldNarrow("fuel", [pex]), true);
  const plan = planNarrowing("fuel", [pex], []);
  assert.ok(plan);
  assert.equal(plan.kind, "entry");
  const body = "Step 1: Text 620-822-0098 to refill the card.\nStep 2: Upload the receipt.";
  const result = verbatimResult({ id: 367, title: pex.title, source: "Playbook", body, attachments: [] });
  assert.equal(result.answer, body);
  assert.deepEqual(result.citations, [
    { articleId: 367, title: pex.title, source: "Playbook", heading: "" },
  ]);
});

test("verbatim result never alters the stored body", () => {
  const body = "# Rates\n\n- Labor $160/hr — see [the matrix](matrix.pdf) for tiers.\n\n**No** summary added.";
  const result = verbatimResult({
    id: 187,
    title: "Penske Road Service",
    source: "Playbook",
    body,
    attachments: [{ name: "matrix.pdf", url: "matrix.pdf" }],
  });
  assert.equal(result.answer, body);
  assert.deepEqual(result.attachments, [{ name: "matrix.pdf", url: "matrix.pdf" }]);
});

test("small remaining set becomes a short title list with article choice keys", () => {
  const plan = planNarrowing("penske", penskeSet.slice(0, 4), []);
  assert.ok(plan);
  assert.equal(plan.kind, "list");
  if (plan.kind === "list") {
    assert.ok(plan.entries.length <= 5);
    assert.equal(plan.remaining, 4);
  }
});

test("depth cap: after three picks the flow shows the title list", () => {
  const many = Array.from({ length: 12 }, (_, i) =>
    candidate(100 + i, `Towing Guide ${["Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot", "Golf", "Hotel", "India", "Juliet", "Kilo", "Lima"][i]} Rates`, "Operations"),
  );
  const plan = planNarrowing("towing", many, ["term:towing", "term:guide", "term:rates"]);
  assert.ok(plan);
  assert.equal(plan.kind, "list");
});

test("stale or bogus path keys are ignored instead of dead-ending", () => {
  const narrowed = applyNarrowingPath(penskeSet, ["term:doesnotexist"]);
  assert.equal(narrowed.length, penskeSet.length);
  const byCategory = applyNarrowingPath(scriptSet, ["cat:Front Office"]);
  assert.equal(byCategory.length, scriptSet.length);
});

test("no candidates: no plan, no narrowing — the existing miss behavior stands", () => {
  assert.equal(planNarrowing("anything", [], []), null);
  assert.equal(shouldNarrow("anything", []), false);
});

test("choices are derived from the entries: identical branches are not offered twice", () => {
  const plan = planNarrowing("script", scriptSet, []);
  assert.ok(plan);
  if (plan.kind === "choices") {
    const branches = plan.choices.map((choice) =>
      applyNarrowingPath(scriptSet, [choice.key])
        .map((e) => e.articleId)
        .join(","),
    );
    assert.equal(new Set(branches).size, branches.length);
  }
});
