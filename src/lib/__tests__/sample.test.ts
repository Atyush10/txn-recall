import { describe, expect, it } from "vitest";
import { enrichAll } from "../engine/enrich";
import { reviewGroups, summarize } from "../engine/insights";
import { parseStatement } from "../parse";
import { sampleDemoCsv, sampleHdfcCsv, sampleSbiCsv } from "../sample";

const fixtures = [
  { name: "HDFC", csv: sampleHdfcCsv, bank: "HDFC Bank", month: "2026-11" },
  { name: "SBI", csv: sampleSbiCsv, bank: "State Bank of India", month: "2026-10" },
];

describe.each(fixtures)("sample fixture: $name", ({ csv, bank, month }) => {
  const text = csv();
  const parsed = parseStatement(text);
  const enriched = enrichAll(parsed.txns);

  it("is deterministic", () => {
    expect(csv()).toBe(text);
  });
  it("is detected as the right bank", () => {
    expect(parsed.bank).toBe(bank);
  });
  it("parses to exactly 84 rows with nothing skipped", () => {
    expect(parsed.txns).toHaveLength(84);
    expect(parsed.skipped).toBe(0);
    expect(parsed.warnings).toEqual([]);
  });
  it("all rows fall in the expected month with unique ids", () => {
    expect(parsed.txns.every((t) => t.date.startsWith(month))).toBe(true);
    expect(new Set(parsed.txns.map((t) => t.id)).size).toBe(84);
  });
  it("does not leak account numbers from the header preamble into transactions", () => {
    expect(JSON.stringify(parsed.txns)).not.toMatch(/Account No|Account Number|MR DEMO USER/i);
  });
  it("every row has a non-empty description, category, reason and payee key", () => {
    for (const e of enriched) {
      expect(e.description.trim()).not.toBe("");
      expect(e.category).toBeTruthy();
      expect(e.reason).toBeTruthy();
      expect(e.payeeKey).toBeTruthy();
    }
  });
  it("identifies >= 95% of value (non-low confidence)", () => {
    const abs = (xs: typeof enriched) => xs.reduce((s, e) => s + Math.abs(e.amount), 0);
    expect(abs(enriched.filter((e) => e.confidence !== "low")) / abs(enriched)).toBeGreaterThanOrEqual(0.95);
  });
  // Auto-done (High from the engine, no tags yet) on a fresh upload, measured 23 Dec 2026: 85% of value, 61% of lines
  it("auto-completes >= 85% of value and >= 60% of lines before any tagging", () => {
    const p = summarize(enriched).progress;
    expect(p.tagged.count).toBe(0);
    expect(p.auto.valuePct).toBeGreaterThanOrEqual(85);
    expect(p.auto.pct).toBeGreaterThanOrEqual(60);
  });
  // PRD US2 (revised): first upload must reach >=65% by count; the rest is anonymous small QR payments
  // that only a user tag (one per payee) can resolve — covered by the "after rules" test below.
  it("identifies >= 65% of debit lines by count at high or medium on first upload (PRD US2, revised)", () => {
    const debits = enriched.filter((e) => e.amount < 0);
    const ok = debits.filter((e) => e.confidence !== "low").length;
    expect(ok / debits.length).toBeGreaterThanOrEqual(0.65);
  });
  it("reaches >= 80% by count after one rule per repeat small-QR payee (PRD US2, month-1 rules)", () => {
    const repeatKeys = [...new Set(enriched.filter((e) => e.confidence === "low" && e.amount < 0).map((e) => e.payeeKey))]
      .filter((k) => enriched.filter((e) => e.payeeKey === k).length > 1);
    const rules = repeatKeys.map((k, i) => ({ id: `r${i}`, payeeKey: k, payeeLabel: k, description: "Tagged", category: "Food & Dining" as const, createdAt: "" }));
    const after = enrichAll(parseStatement(sampleHdfcCsv()).txns, { rules }).filter((e) => e.amount < 0);
    expect(after.filter((e) => e.confidence !== "low").length / after.length).toBeGreaterThanOrEqual(0.8);
  });
  it("keeps the hard small-QR payments low-confidence so they reach the inbox", () => {
    const small = enriched.filter((e) => e.confidence === "low" && e.amount < 0 && -e.amount <= 200);
    expect(small.length).toBeGreaterThan(10);
    expect(small.every((e) => e.suggestions.length >= 3)).toBe(true);
  });
  it("classifies the headline cases correctly", () => {
    const find = (re: RegExp) => enriched.filter((e) => re.test(e.narration));
    expect(find(/RENT$/)[0]).toMatchObject({ category: "Rent" });
    expect(find(/SALARY/)[0]).toMatchObject({ category: "Income", confidence: "high" });
    expect(find(/ATW-/)[0]).toMatchObject({ category: "Cash" });
    expect(find(/SWIGGY-swiggy\.in/).every((e) => e.category === "Food & Dining" && e.confidence === "high")).toBe(true);
    expect(find(/LIC OF INDIA/)[0]).toMatchObject({ category: "Insurance" });
  });
});

describe("demo sample month (Try with a sample statement)", () => {
  const parsed = parseStatement(sampleDemoCsv());
  const enriched = enrichAll(parsed.txns);
  const narr = parsed.txns.map((t) => t.narration).join("\n");

  it("is about 150 lines of one month, all parsed", () => {
    expect(parsed.txns).toHaveLength(150);
    expect(parsed.skipped).toBe(0);
    expect(new Set(parsed.txns.map((t) => t.date.slice(0, 7)))).toEqual(new Set(["2026-11"]));
  });

  it("covers the brief: salary, rent, an ATM withdrawal, person-to-person both ways, small QR payments, repeat payees, known brands", () => {
    expect(enriched.some((t) => t.amount > 100000 && t.category === "Income")).toBe(true);
    expect(enriched.some((t) => /rent/i.test(t.narration) && t.amount < 0)).toBe(true);
    expect(parsed.txns.filter((t) => /^ATW-/.test(t.narration)).length).toBeGreaterThanOrEqual(1);
    expect(enriched.filter((t) => t.source === "p2p").some((t) => t.amount > 0)).toBe(true);
    expect(enriched.filter((t) => t.source === "p2p").some((t) => t.amount < 0)).toBe(true);
    expect(enriched.filter((t) => t.amount < 0 && -t.amount <= 60).length).toBeGreaterThanOrEqual(20);
    expect(enriched.filter((t) => t.source === "merchant").length).toBeGreaterThanOrEqual(40);
    expect(reviewGroups(enriched.filter((t) => t.confidence !== "high")).some((g) => g.txns.length >= 10)).toBe(true);
  });

  it("uses no real-looking people, UPI IDs or account numbers", () => {
    // Every person is "<First> Example" or "<First> Sample"
    for (const t of enriched.filter((t) => t.source === "p2p" && t.decoded.payeeName)) expect(t.decoded.payeeName).toMatch(/\b(example|sample)\b/i);
    // Every UPI ID is visibly invented: a sample/example handle or an all-zero merchant number
    for (const vpa of narr.match(/(?<=-)[\w.]+@[a-z]+/gi) ?? []) expect(vpa).toMatch(/sample|example|^q0{6}\d+@|^paytmqr0+demo|^1?0{8,}\d@|^bharatpe\.0+\d@/i);
    // Card and account numbers are masked to zeros
    const masked = narr.match(/\d*X{4,}\d+/g) ?? [];
    expect(masked.length).toBeGreaterThan(0);
    for (const m of masked) expect(m).toMatch(/^0*X+0+$/);
    // No 10-digit phone numbers
    expect(narr.replace(/-\d{12}-/g, "-")).not.toMatch(/(?<!\d)[6-9]\d{9}(?!\d)/);
  });

  it("is routed through the real engine: a mix of done and to-review, not pre-labelled", () => {
    const s = summarize(enriched);
    expect(s.progress.auto.count).toBeGreaterThan(50);
    expect(s.progress.review.count).toBeGreaterThan(30);
    expect(s.progress.tagged.count).toBe(0);
  });
});
