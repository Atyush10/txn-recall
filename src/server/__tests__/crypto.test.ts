import { beforeAll, describe, expect, it } from "vitest";
import { randomBytes, createCipheriv } from "node:crypto";
import { decrypt, encrypt, isCurrent } from "../crypto-core";

beforeAll(() => {
  process.env.ENCRYPTION_KEY_V1 = randomBytes(32).toString("base64");
  process.env.ENCRYPTION_KEY_V2 = randomBytes(32).toString("base64");
  process.env.ENCRYPTION_KEY_CURRENT = "v1";
});

const A = { userId: "userA", column: "Transaction.narration" } as const;

describe("AES-GCM field encryption with AAD binding", () => {
  it("round-trips for the same user and column", () => {
    expect(decrypt(encrypt("UPI-SWIGGY-swiggy.in@icici", A), A)).toBe("UPI-SWIGGY-swiggy.in@icici");
  });
  it("uses a fresh IV every time", () => expect(encrypt("x", A)).not.toBe(encrypt("x", A)));
  it("fails if the value is moved to another user's row", () => {
    expect(() => decrypt(encrypt("secret", A), { ...A, userId: "userB" })).toThrow();
  });
  it("fails if the value is moved to another column", () => {
    expect(() => decrypt(encrypt("secret", A), { ...A, column: "QuickNote.note" })).toThrow();
  });
  it("fails on tampering", () => {
    const c = encrypt("secret", A).split(".");
    c[4] = Buffer.from("tampered").toString("base64url");
    expect(() => decrypt(c.join("."), A)).toThrow();
  });
  it("rejects legacy unbound ciphertext unless explicitly allowed (migration only)", () => {
    const iv = randomBytes(12);
    const k = Buffer.from(process.env.ENCRYPTION_KEY_V1!, "base64");
    const ci = createCipheriv("aes-256-gcm", k, iv);
    const ct = Buffer.concat([ci.update("legacy", "utf8"), ci.final()]);
    const legacy = ["v1", iv.toString("base64url"), ci.getAuthTag().toString("base64url"), ct.toString("base64url")].join(".");
    expect(() => decrypt(legacy, A)).toThrow(/reencrypt/);
    expect(decrypt(legacy, A, { allowLegacy: true })).toBe("legacy");
  });
  it("supports key rotation: old values still decrypt; isCurrent flags them for re-encryption", () => {
    const old = encrypt("rotate me", A);
    process.env.ENCRYPTION_KEY_CURRENT = "v2";
    expect(isCurrent(old)).toBe(false);
    expect(decrypt(old, A)).toBe("rotate me");
    const fresh = encrypt("rotate me", A);
    expect(fresh.startsWith("a1.v2.")).toBe(true);
    expect(isCurrent(fresh)).toBe(true);
    process.env.ENCRYPTION_KEY_CURRENT = "v1";
  });
  it("refuses unknown key versions (no env-var probing from DB contents)", () => {
    expect(() => decrypt("a1.HMAC_KEY.aa.bb.cc", A)).toThrow(/Unknown key version/);
  });
  it("rejects truncated auth tags and non-standard IVs (security re-review L1)", () => {
    const c = encrypt("secret", A).split(".");
    const short = [...c]; short[3] = Buffer.from(c[3], "base64url").subarray(0, 4).toString("base64url");
    expect(() => decrypt(short.join("."), A)).toThrow(/Malformed/);
    const badIv = [...c]; badIv[2] = Buffer.from("123456789012345678").toString("base64url");
    expect(() => decrypt(badIv.join("."), A)).toThrow(/Malformed/);
  });
  it("requires a userId", () => expect(() => encrypt("x", { userId: "", column: "QuickNote.note" })).toThrow());
});
