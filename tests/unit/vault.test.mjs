import test from "node:test";
import assert from "node:assert/strict";
import { createVault, openVault, encryptText, decryptText, isEncrypted, pinProblem } from "../../js/lib/vault.js";

test("round trip with the right PIN", async () => {
  const { header, key } = await createVault("2468");
  const s = await encryptText(key, JSON.stringify({ sleep: { bed: "23:10" }, note: "頭痛 🤕" }));
  assert.ok(isEncrypted(s) && !s.includes("23:10"), "ciphertext hides the content");
  const again = await openVault(JSON.parse(JSON.stringify(header)), "2468"); // header survives JSON storage
  assert.equal(JSON.parse(await decryptText(again, s)).note, "頭痛 🤕");
});
test("wrong PIN is refused", async () => {
  const { header } = await createVault("2468");
  await assert.rejects(openVault(header, "1357"), (e) => e.code === "wrong-pin");
});
test("same text encrypts differently each time (random IV)", async () => {
  const { key } = await createVault("0000");
  assert.notEqual(await encryptText(key, "x"), await encryptText(key, "x"));
});
test("tampered ciphertext fails", async () => {
  const { key } = await createVault("0000");
  const s = await encryptText(key, "hello"), bad = s.slice(0, -4) + (s.endsWith("AAAA") ? "BBBB" : "AAAA");
  await assert.rejects(decryptText(key, bad));
});
test("plain values pass through (written before the lock)", async () => {
  const { key } = await createVault("0000");
  assert.equal(await decryptText(key, '{"a":1}'), '{"a":1}');
});
test("PIN rules", () => {
  assert.equal(pinProblem("1234"), null);
  assert.ok(pinProblem("123")); assert.ok(pinProblem("12a4")); assert.ok(pinProblem("1234567890123")); assert.ok(pinProblem(""));
});
