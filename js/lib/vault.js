// 健康日誌 — optional PIN lock for the on-device copy (local mode). PBKDF2-SHA-256 turns the PIN into an
// AES-GCM-256 key; each stored value becomes "enc1:" + base64(12-byte IV ‖ ciphertext). The key exists only in
// memory; nothing derived from the PIN is stored except `check`, a known text encrypted with it, so a wrong PIN
// is recognised (AES-GCM fails to authenticate). Forgetting the PIN makes the data unreadable: there is no reset.
// Pure (Web Crypto only): unit-tested in tests/unit/vault.test.mjs.
export const VAULT_PREFIX = "enc1:";
export const VAULT_ITERATIONS = 200000;
const CHECK_TEXT = "health-journal-vault";
const subtle = () => globalThis.crypto.subtle;
const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (bytes) => { let s = ""; for (const b of bytes) s += String.fromCharCode(b); return btoa(s); };
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export const isEncrypted = (s) => typeof s === "string" && s.startsWith(VAULT_PREFIX);
// PINs: 4–12 digits (a phone keypad), so the rule is easy to say and the input can use inputmode="numeric".
export const pinProblem = (pin) => !/^\d+$/.test(pin || "") ? "PIN 只能是數字" : pin.length < 4 ? "PIN 至少 4 位數" : pin.length > 12 ? "PIN 最多 12 位數" : null;

export async function deriveKey(pin, salt, iterations = VAULT_ITERATIONS) {
  const base = await subtle().importKey("raw", enc.encode(pin), "PBKDF2", false, ["deriveKey"]);
  return subtle().deriveKey({ name: "PBKDF2", salt, iterations, hash: "SHA-256" }, base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
}
export async function encryptText(key, text) {
  const iv = globalThis.crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await subtle().encrypt({ name: "AES-GCM", iv }, key, enc.encode(text)));
  const out = new Uint8Array(iv.length + ct.length); out.set(iv); out.set(ct, iv.length);
  return VAULT_PREFIX + b64(out);
}
export async function decryptText(key, stored) {
  if (!isEncrypted(stored)) return stored; // a value written before the lock was turned on
  const all = unb64(stored.slice(VAULT_PREFIX.length));
  const pt = await subtle().decrypt({ name: "AES-GCM", iv: all.slice(0, 12) }, key, all.slice(12));
  return dec.decode(pt);
}
// New vault: the header to store (salt, iterations, check) and the key to keep in memory.
export async function createVault(pin) {
  const salt = globalThis.crypto.getRandomValues(new Uint8Array(16));
  const key = await deriveKey(pin, salt);
  return { header: { v: 1, salt: b64(salt), iter: VAULT_ITERATIONS, check: await encryptText(key, CHECK_TEXT) }, key };
}
// The key for a stored header, or throws { code: "wrong-pin" }.
export async function openVault(header, pin) {
  if (!header || header.v !== 1) throw { code: "bad-header" };
  const key = await deriveKey(pin, unb64(header.salt), header.iter);
  let ok = false;
  try { ok = (await decryptText(key, header.check)) === CHECK_TEXT; } catch (e) { ok = false; }
  if (!ok) throw { code: "wrong-pin" };
  return key;
}
