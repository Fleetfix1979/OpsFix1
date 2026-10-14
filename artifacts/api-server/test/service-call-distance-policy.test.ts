import assert from "node:assert/strict";
import test from "node:test";
import { chunkBody } from "../src/lib/knowledgeIngest";
import { SERVICE_CALL_DISTANCE_POLICY } from "../src/restore/serviceCallDistancePolicy";

test("service-call referral retains exact distance, locations and company scope", () => {
  const policy = SERVICE_CALL_DISTANCE_POLICY;
  assert.equal(policy.source, "Standard");
  assert.equal(policy.category, "Operations");
  assert.equal(policy.groupKey, null);
  assert.match(policy.summary, /more than 60 miles from Pittsburg, KS or Joplin/);
  assert.match(policy.body, /does not change guidance for calls at or below 60 miles/);
});

test("indexed referral keeps website and no-staff-search rule together", () => {
  const chunks = chunkBody(SERVICE_CALL_DISTANCE_POLICY.body);
  assert.equal(chunks.length, 1);
  const indexed = chunks[0].content;
  assert.match(indexed, /more than 60 miles from Pittsburg, KS or Joplin/);
  assert.ok(indexed.includes("[nttsbreakdown.com](https://nttsbreakdown.com)"));
  assert.match(indexed, /Do not spend time searching for, calling around to find, or compiling a list/);
  assert.match(indexed, /let them conduct their own search/);
});
