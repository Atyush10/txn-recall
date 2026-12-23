import { describe, expect, it } from "vitest";
import { enrichAll } from "../engine/enrich";
import { summarize } from "../engine/insights";
import { parseStatement } from "../parse";
import { sampleHdfcCsv, sampleSbiCsv } from "../sample";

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
