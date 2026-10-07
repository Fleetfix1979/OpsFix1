import assert from "node:assert/strict";
import test from "node:test";
import { DIAGNOSTIC_TEST_TRAINING_ARTICLES, ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES } from "../src/restore/applyDiagnosticTestTraining";
import { chunkBody } from "../src/lib/knowledgeIngest";

test("the five requested guides have complete searchable training content", () => {
  assert.equal(DIAGNOSTIC_TEST_TRAINING_ARTICLES.length, 5);
  assert.equal(new Set(DIAGNOSTIC_TEST_TRAINING_ARTICLES.map((a) => a.title)).size, 5);
  for (const article of DIAGNOSTIC_TEST_TRAINING_ARTICLES) {
    assert.equal(article.source, "Training Reference");
    assert.equal(article.groupKey, "technicians");
    for (const section of ["Equipment", "Safety", "procedure", "Interpretation", "Required RO documentation", "Reference"]) {
      assert.ok(article.body.toLowerCase().includes(section.toLowerCase()), `${article.title}: ${section}`);
    }
    assert.match(article.body, /vehicle\/engine service information.*take priority/);
    assert.match(article.body, /https:\/\//);
    const chunks = chunkBody(article.body);
    assert.ok(chunks.length >= 3);
    assert.match(chunks.map((c) => c.content).join("\n\n"), /Required RO documentation/);
  }
});

test("critical test-specific safety limits and screening limitations are retained", () => {
  const [compression, voltage, cooling, draw, injector] = DIAGNOSTIC_TEST_TRAINING_ARTICLES;
  assert.match(compression.body, /Do not perform a wet compression test on a diesel engine/);
  assert.match(compression.body, /Treat imbalance as a screening result/);
  assert.match(voltage.body, /Never connect a meter set to current directly across the battery/);
  assert.match(voltage.body, /near-zero drop.*does not prove/);
  assert.match(cooling.body, /Never remove.*cap from a hot or pressurized system/);
  assert.match(cooling.body, /Release all test pressure.*before disconnecting/);
  assert.match(draw.body, /Never crank or start the engine.*series ammeter/);
  assert.match(draw.body, /no universal milliamp pass\/fail/);
  assert.match(injector.body, /Never connect it to high-pressure rails/);
  assert.match(injector.body, /Not every injector system permits an open graduated-bottle test/);
});

test("the next five guides are distinct, complete, and searchable", () => {
  assert.equal(ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES.length, 5);
  const all = [...DIAGNOSTIC_TEST_TRAINING_ARTICLES, ...ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES];
  assert.equal(new Set(all.map((a) => a.title)).size, 10);
  for (const article of ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES) {
    assert.equal(article.source, "Training Reference");
    assert.equal(article.groupKey, "technicians");
    for (const section of ["Equipment", "Safety", "Step-by-step procedure", "Interpretation", "Required RO documentation", "Reference"]) {
      assert.ok(article.body.includes(section), `${article.title}: ${section}`);
    }
    assert.match(article.body, /vehicle\/engine service information.*take priority/);
    assert.match(article.body, /https:\/\//);
    const chunks = chunkBody(article.body);
    assert.ok(chunks.length >= 3);
    assert.match(chunks.map((c) => c.content).join("\n\n"), /Required RO documentation/);
  }
});

test("the next five retain pressure, engine, exhaust, and brake safety boundaries", () => {
  const [boost, oil, crankcase, exhaust, brakes] = ADDITIONAL_DIAGNOSTIC_TRAINING_ARTICLES;
  assert.match(boost.body, /remain out of the line of the adapters while pressurized/);
  assert.match(boost.body, /Release all pressure.*before touching clamps/);
  assert.match(oil.body, /Do not keep an engine running with confirmed unsafe oil pressure/);
  assert.match(crankcase.body, /Do not block or clamp the crankcase breather/);
  assert.match(crankcase.body, /pressure alone does not quantify ring wear/);
  assert.match(exhaust.body, /Do not start a forced regeneration/);
  assert.match(exhaust.body, /carbon-monoxide poisoning/);
  assert.match(brakes.body, /Chock the wheels before releasing parking brakes/);
  assert.match(brakes.body, /Never dismantle a spring-brake chamber/);
  assert.match(brakes.body, /air-leak test alone does not prove braking performance/);
});
