import { describe, expect, it } from "vitest";
import { parseAmount, parseStatement, splitCsv, MAX_CELL, MAX_NARRATION } from "../parse";
import { decodeNarration } from "../engine/decode";
import { classify } from "../engine/enrich";
import { recurring, summarize } from "../engine/insights";
import type { Enriched, RawTxn } from "../types";

const raw = (narration: string, amount: number): RawTxn => ({ id: "t", date: "2026-11-01", narration, amount });
const cls = (n: string, a: number) => classify(raw(n, a), decodeNarration(n));

describe("regressions from ECC code review", () => {
  it.each([
    ["250.00Dr", -250],
    ["250.00 dr", -250],
    ["250.00Cr", 250],
    ["250.00-", -250],
    ["-1,200.50", -1200.5],
  ])("parseAmount(%j) = %d", (s, v) => expect(parseAmount(s)).toBe(v));

  it("rejects hex / junk amounts instead of mis-reading them", () => {
    expect(parseAmount("0x10")).toBeNull();
    expect(parseAmount("12abc")).toBeNull();
  });

  it("an ATM cash deposit (credit) is not labelled a withdrawal", () => {
    const r = cls("ATM CASH DEPOSIT 123456", 5000);
    expect(r.description).not.toMatch(/withdrawal/i);
    expect(r.category).not.toBe("Cash");
  });

  it("a mutual-fund SIP with 'AMC' in the narration is not a bank charge", () => {
    const r = cls("ACH D- NIPPON INDIA AMC SIP 5000", -5000);
    expect(r.category).not.toBe("Fees & Charges");
  });

  it("Dr/Cr type column only accepts real debit/credit words ('DEPOSIT' is a credit)", () => {
    const csv = "Date,Description,Amount,Type\n01/11/2026,Cash deposit at branch,1000,DEPOSIT\n02/11/2026,Swiggy,250,DR\n";
    const p = parseStatement(csv);
    expect(p.txns.map((t) => t.amount)).toEqual([1000, -250]);
  });

  it("caps huge cells and narrations (authenticated CPU/response-size DoS)", () => {
    const big = "A".repeat(1_000_000);
    expect(splitCsv(`a,${big}\n`)[0][1].length).toBe(MAX_CELL);
    const p = parseStatement(`Date,Narration,Withdrawal Amt.,Deposit Amt.\n01/11/2026,${big},10,\n`);
    expect(p.txns[0].narration.length).toBe(MAX_NARRATION);
  });

  it("summaries are exact in paise (no float drift)", () => {
    const txns = Array.from({ length: 30 }, (_, i) => ({ id: `t${i}`, date: "2026-11-01", amount: -19.99, category: "Food & Dining", confidence: "high" }) as Enriched);
    expect(summarize(txns).spend).toBe(599.7);
  });

  it("food payees seen in only 2 months are not 'recurring'; subscriptions are", () => {
    const mk = (date: string, key: string, category: Enriched["category"], amount: number) =>
      ({ id: `${key}${date}`, date, amount, payeeKey: key, description: key, category, confidence: "high" }) as Enriched;
    const all = [
      mk("2026-10-05", "swiggy", "Food & Dining", -300), mk("2026-11-05", "swiggy", "Food & Dining", -310),
      mk("2026-10-03", "netflix", "Entertainment & Subscriptions", -649), mk("2026-11-03", "netflix", "Entertainment & Subscriptions", -649),
    ];
    expect(recurring(all).map((r) => r.payeeKey)).toEqual(["netflix"]);
  });

  it("recurring() doesn't crash when a payee's amounts are all far from the median (found in browser E2E)", () => {
    const mk = (date: string, amount: number) => ({ id: date, date, amount, payeeKey: "p", description: "p", category: "Shopping", confidence: "high" }) as Enriched;
    expect(() => recurring([mk("2026-10-01", -100), mk("2026-11-01", -5000)])).not.toThrow();
    expect(recurring([mk("2026-10-01", -100), mk("2026-11-01", -5000)])).toEqual([]);
  });
});
