import assert from "node:assert/strict";
import test from "node:test";
import { chunkBody } from "../src/lib/knowledgeIngest";
import { CUSTOMER_MAKE_IT_HAPPEN_POLICY } from "../src/restore/customerMakeItHappenPolicy";

test("customer recovery policy is company-wide and retains the per-customer cap", () => {
  const policy = CUSTOMER_MAKE_IT_HAPPEN_POLICY;
  assert.equal(policy.source, "Standard");
  assert.equal(policy.category, "Operations");
  assert.equal(policy.groupKey, null);
  assert.match(policy.summary, /up to \$350 total per customer/);
  assert.match(policy.body, /not \$350 per repair, tow, adjustment or employee/);
  assert.match(policy.body, /Check prior amounts used/);
  assert.match(policy.body, /Do not split a resolution to exceed the limit/);
});

test("indexed policy keeps eligible problems, the cap and explanation together", () => {
  const chunks = chunkBody(CUSTOMER_MAKE_IT_HAPPEN_POLICY.body);
  assert.equal(chunks.length, 1);
  const indexed = chunks[0].content;
  assert.match(indexed, /\$350 total per customer/);
  assert.match(indexed, /repair problem, towing issue, overcharge/);
  assert.match(indexed, /not an automatic \$350 payout/);
  assert.match(indexed, /date, employee, problem, action taken, dollar amount used and why/);
  assert.match(indexed, /must be able to clearly explain why/);
  assert.match(indexed, /bring it to management rather than exceeding/);
});
