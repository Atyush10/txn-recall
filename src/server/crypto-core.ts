import { createCipheriv, createDecipheriv, createHash, createHmac, createSecretKey, randomBytes, timingSafeEqual, type KeyObject } from "node:crypto";

/**
 * Field-level encryption: AES-256-GCM with versioned keys and associated data (AAD).
 *
 * Current format: "a1.<keyVersion>.<iv>.<tag>.<ciphertext>" (base64url parts).
 * The AAD is "<userId>|<Table.column>", so a ciphertext only decrypts for the user and column it was
 * written for — copying a value into another user's row or another column fails authentication.
 * Legacy format (no AAD): "<keyVersion>.<iv>.<tag>.<ciphertext>" — readable for migration only
 * (`npm run reencrypt` upgrades everything to a1 with the current key).
 */
export type Column =
  | "Transaction.narration"
  | "Transaction.overrideDesc"
  | "Transaction.aiDesc"
  | "Rule.payeeKey"
  | "Rule.payeeLabel"
  | "Rule.description"
  | "QuickNote.note";

export interface Aad {
  userId: string;
  column: Column;
}

// KeyObjects, not Buffers: passing raw bytes makes Node rebuild a key object on every call,
// which profiling showed was the single biggest CPU cost of an upload (1,000 calls per 500 rows).
const keyCache = new Map<string, KeyObject>();
function key(version: string): KeyObject {
  if (!/^v\d{1,3}$/.test(version)) throw new Error("Unknown key version");
  const cached = keyCache.get(version);
  if (cached) return cached;
  const raw = process.env[`ENCRYPTION_KEY_${version.toUpperCase()}`];
  if (!raw) throw new Error(`Missing ENCRYPTION_KEY_${version.toUpperCase()}`);
  const buf = Buffer.from(raw, "base64");
  if (buf.length !== 32) throw new Error(`ENCRYPTION_KEY_${version.toUpperCase()} must be 32 bytes (base64)`);
  const k = createSecretKey(buf);
  keyCache.set(version, k);
  return k;
}

export const currentKeyVersion = () => process.env.ENCRYPTION_KEY_CURRENT || "v1";
const aadBytes = (a: Aad) => Buffer.from(`${a.userId}|${a.column}`, "utf8");

export function encrypt(plain: string, aad: Aad): string {
  if (!aad.userId) throw new Error("encrypt: userId required for AAD");
  const v = currentKeyVersion();
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key(v), iv);
  c.setAAD(aadBytes(aad));
  const ct = Buffer.concat([c.update(plain, "utf8"), c.final()]);
  return ["a1", v, iv.toString("base64url"), c.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
}

export function decrypt(payload: string, aad: Aad, opts: { allowLegacy?: boolean } = {}): string {
  const parts = payload.split(".");
  const bound = parts[0] === "a1";
  if (!bound && !opts.allowLegacy) throw new Error("Unbound (legacy) ciphertext; run npm run reencrypt");
  const [v, iv, tag, ct] = bound ? parts.slice(1) : parts;
  if (!v || !iv || !tag || ct === undefined) throw new Error("Malformed ciphertext");
  const k = key(v); // validates the key version first
  const ivBuf = Buffer.from(iv, "base64url");
  const tagBuf = Buffer.from(tag, "base64url");
  // Reject truncated tags (Node would otherwise accept e.g. 4-byte tags) and non-standard IVs
  if (ivBuf.length !== 12 || tagBuf.length !== 16) throw new Error("Malformed ciphertext");
  const d = createDecipheriv("aes-256-gcm", k, ivBuf, { authTagLength: 16 });
  if (bound) d.setAAD(aadBytes(aad));
  d.setAuthTag(tagBuf);
  return Buffer.concat([d.update(Buffer.from(ct, "base64url")), d.final()]).toString("utf8");
}

/** True if this value is already in the current format with the current key. */
export const isCurrent = (payload: string) => payload.startsWith(`a1.${currentKeyVersion()}.`);

/** Keyed blind index for equality lookups on encrypted values (scoped per user by the caller). */
let hmacKey: { raw: string; key: KeyObject } | null = null;
export function blindIndex(value: string): string {
  const raw = process.env.HMAC_KEY ?? "";
  if (hmacKey?.raw !== raw) {
    const buf = Buffer.from(raw, "base64");
    if (buf.length < 32) throw new Error("HMAC_KEY must be 32 bytes (base64)");
    hmacKey = { raw, key: createSecretKey(buf) };
  }
  return createHmac("sha256", hmacKey.key).update(value).digest("base64url");
}

export const sha256 = (s: string) => createHash("sha256").update(s).digest("base64url");
export const randomToken = (bytes = 32) => randomBytes(bytes).toString("base64url");

export function safeEqual(a: string, b: string): boolean {
  const ab = Buffer.from(a), bb = Buffer.from(b);
  return ab.length === bb.length && timingSafeEqual(ab, bb);
}
