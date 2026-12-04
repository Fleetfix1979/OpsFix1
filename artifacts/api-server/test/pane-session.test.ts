import assert from "node:assert/strict";
import test from "node:test";
import {
  clearedPaneSessionCookie,
  hashPaneToken,
  paneSessionCookie,
  readPaneToken,
} from "../src/lib/paneSession";

test("pane cookie helpers: token shape, hashing and cookie attributes", () => {
  const token = "A".repeat(43);
  assert.equal(readPaneToken(`opsfix_pane=${token}`), token);
  assert.equal(readPaneToken(`other=1; opsfix_pane=${token}; theme=dark`), token);
  assert.equal(readPaneToken(`opsfix_pane_extra=${token}`), null);
  assert.equal(readPaneToken("opsfix_pane=too-short"), null);
  assert.equal(readPaneToken("opsfix_pane="), null);
  assert.equal(readPaneToken(""), null);
  assert.equal(readPaneToken(undefined), null);

  // Only the hash is ever stored: it is stable, hex, and not the token.
  assert.equal(hashPaneToken(token), hashPaneToken(token));
  assert.match(hashPaneToken(token), /^[0-9a-f]{64}$/);
  assert.notEqual(hashPaneToken(token), token);

  const cookie = paneSessionCookie(token);
  assert.ok(cookie.startsWith(`opsfix_pane=${token};`));
  for (const attribute of ["HttpOnly", "Secure", "SameSite=None", "Partitioned", "Path=/", "Max-Age=2592000"]) {
    assert.ok(cookie.includes(attribute), `session cookie sets ${attribute}`);
  }
  assert.ok(!cookie.includes("__Host-"), "session cookie must not use the __Host- prefix");

  const cleared = clearedPaneSessionCookie();
  assert.ok(cleared.startsWith("opsfix_pane=;"));
  assert.ok(cleared.includes("Max-Age=0"));
  assert.ok(cleared.includes("Partitioned"), "clearing must match the partitioned cookie");
});
