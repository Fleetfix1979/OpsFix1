import assert from "node:assert/strict";
import test from "node:test";
import {
  replacePhoneOutageSection,
  PHONE_OUTAGE_INSTRUCTION,
} from "../src/restore/applyPhoneOutageSupport.ts";

const existing = `OTHER PLAYBOOK TOPIC

PHONES AND PHONE SYSTEM
If there is a problem with the phones and / or the phone system follow the following
steps.
1. Restart the phone modem and the phone system.
2. If phone is still not working call Craw Kan.
3. Call Dan Ellis to arrange backup cellphone transfer.
5. Sean will also have to check with Oktorocket`;

const document = `${existing}

-- 23 of 33 --

PRINTERS
SEE COMPUTERS`;

test("replaces the phone-reset system with only the required Oktorocket contacts", () => {
  const amended = replacePhoneOutageSection(document);
  assert.match(amended, /must call Oktorocket Technical Support/);
  assert.match(amended, /\(847\) 243-6921/);
  assert.match(amended, /support@oktorocket\.com/);
  assert.match(amended, /oktorocket\.com/);
  assert.match(amended, /660 Bakers Bridge Avenue, Franklin, Tennessee, 37067/);
  assert.doesNotMatch(amended, /Restart the phone modem|Craw Kan|Call Dan Ellis|Sean will also have to check/);
  assert.equal(amended.split(PHONE_OUTAGE_INSTRUCTION).length, 2);
  assert.match(amended, /PRINTERS\nSEE COMPUTERS/);
  assert.equal(replacePhoneOutageSection(amended), amended);
});

test("does not rewrite manager-edited phone instructions", () => {
  assert.throws(
    () => replacePhoneOutageSection(document.replace("Restart the phone modem and the phone system", "Use updated procedure")),
    /review before replacing/,
  );
});