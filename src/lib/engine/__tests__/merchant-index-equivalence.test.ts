import { describe, expect, it } from "vitest";
import { MERCHANTS, findMerchant, type Merchant } from "../merchants";
import { decodeNarration } from "../decode";
import { parseStatement } from "../../parse";
import { sampleHdfcCsv, sampleSbiCsv } from "../../sample";

// The ORIGINAL linear-scan matcher, kept here as the reference the indexed version must equal exactly.
const clean = (s: string) => ` ${s.toLowerCase().replace(/[^a-z0-9]+/g, " ").trim()} `;
const WORDS = MERCHANTS.flatMap((mer) => mer.words.map((w) => ({ w: ` ${w} `, mer }))).sort((a, b) => b.w.length - a.w.length);
function reference(o: { payeeName?: string; narration: string }): { mer: Merchant; via: string } | null {
  if (o.payeeName) {
    const t = clean(o.payeeName);
    for (const { w, mer } of WORDS) {
      if (w.trim().length <= 3 && t.trim() !== w.trim()) continue;
      if (t.includes(w)) return { mer, via: "name" };
    }
  }
  const t = clean(o.narration);
  for (const { w, mer } of WORDS) {
    if (w.trim().length < 4) continue;
    if (t.includes(w)) return { mer, via: "narration" };
  }
  return null;
}

const same = (o: { payeeName?: string; narration: string }) => {
  const a = findMerchant(o);
  const b = reference(o);
  return (a?.merchant.name ?? null) === (b?.mer.name ?? null) && (a?.via ?? null) === (b?.via ?? null);
};

describe("indexed merchant matcher gives exactly the same results as the original scan", () => {
  it("on every sample statement line (both banks)", () => {
    const lines = [...parseStatement(sampleHdfcCsv()).txns, ...parseStatement(sampleSbiCsv()).txns];
    for (const t of lines) {
      const d = decodeNarration(t.narration);
      expect(same({ payeeName: d.payeeName, narration: t.narration }), t.narration).toBe(true);
    }
  });

  it("on 3,000 random narrations built from merchant phrases, near-misses and noise", () => {
    let seed = 12345;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    const phrases = MERCHANTS.flatMap((m) => m.words);
    const noise = ["upi", "dr", "pay", "store", "ltd", "india", "payment", "ola", "jio", "kfc", "lic", "emi", "sip", "the", "a", "123456", "smith", "pvt"];
    const pick = <T,>(xs: T[]) => xs[Math.floor(rnd() * xs.length)];
    for (let i = 0; i < 3000; i++) {
      const parts = Array.from({ length: 1 + Math.floor(rnd() * 5) }, () => (rnd() < 0.5 ? pick(phrases) : pick(noise)));
      const sep = pick([" ", "-", "/", ".", " - "]);
      const narration = parts.join(sep).toUpperCase();
      const payeeName = rnd() < 0.5 ? parts.slice(0, 1 + Math.floor(rnd() * 2)).join(" ") : undefined;
      expect(same({ payeeName, narration }), `${payeeName} | ${narration}`).toBe(true);
    }
  });
});
