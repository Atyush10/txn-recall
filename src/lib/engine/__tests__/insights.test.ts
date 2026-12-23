import { describe, expect, it } from "vitest";
import type { Category, Confidence, Enriched } from "../../types";
import { byCategory, memoryJoggers, monthLabel, monthOf, monthsIn, recurring, reviewGroups, smallLeakage, summarize, topPayees } from "../insights";

let n = 0;
function tx(over: Partial<Enriched> & { amount: number; date?: string }): Enriched {
  const id = over.id ?? `e${++n}`;
  return {
    id,
    date: over.date ?? "2026-11-05",
    narration: "x",
    amount: over.amount,
    decoded: { rail: "UPI" },
    description: over.description ?? "Thing",
    category: (over.category ?? "Shopping") as Category,
    confidence: (over.confidence ?? "high") as Confidence,
    reason: "r",
    source: over.source ?? "merchant",
    payeeKey: over.payeeKey ?? "vpa:thing@x",
    payeeLabel: "Thing",
    suggestions: [],
  };
}

describe("month helpers", () => {
  it("monthOf / monthsIn (desc, unique) / monthLabel", () => {
    expect(monthOf("2026-11-05")).toBe("2026-11");
    expect(monthsIn([tx({ amount: -1, date: "2026-10-01" }), tx({ amount: -1, date: "2026-11-01" }), tx({ amount: -1, date: "2026-11-09" })])).toEqual(["2026-11", "2026-10"]);
    expect(monthLabel("2026-11")).toBe("November 2026");
  });
});

describe("summarize", () => {
  const data = [
    tx({ amount: 100000, category: "Income" }),
    tx({ amount: -1000, category: "Groceries" }),
    tx({ amount: -500, category: "Food & Dining", confidence: "low" }),
    tx({ amount: -20000, category: "Transfers", confidence: "medium" }),
    tx({ amount: -10000, category: "Investments" }),
    tx({ amount: 300, category: "Transfers" }),
  ];
  const s = summarize(data);

  it("money in / out / net", () => {
    expect(s.moneyIn).toBe(100300);
    expect(s.moneyOut).toBe(31500);
    expect(s.net).toBe(100300 - 31500);
  });
  it("spend excludes Transfers, Investments and Income", () => {
    expect(s.spend).toBe(1500);
  });
  // Requirement change (Dec 2026): Medium no longer counts as identified; it is in "Needs review" with Low.
  it("splits lines into auto-done (High from the engine), tagged by you, and needs review (Medium and Low)", () => {
    expect(s.count).toBe(6);
    expect(s.progress.auto.count).toBe(4);
    expect(s.progress.tagged.count).toBe(0);
    expect(s.progress.review.count).toBe(2);
    expect(s.progress.auto.pct).toBe(Math.round((4 / 6) * 100));
  });
  it("value % is weighted by absolute amount", () => {
    const total = 100000 + 1000 + 500 + 20000 + 10000 + 300;
    expect(s.progress.auto.valuePct).toBe(Math.round(((total - 500 - 20000) / total) * 100));
    expect(s.progress.review.valuePct).toBe(Math.round(((500 + 20000) / total) * 100));
  });
  it("High from your edit, your rule or your note counts as tagged, not auto-done", () => {
    const st = summarize([tx({ amount: -1, source: "user" }), tx({ amount: -1, source: "rule" }), tx({ amount: -1, source: "note" }), tx({ amount: -1, source: "merchant" }), tx({ amount: -1, source: "note", confidence: "medium" })]);
    expect([st.progress.auto.count, st.progress.tagged.count, st.progress.review.count]).toEqual([1, 3, 1]);
  });
  it("empty input yields zeros, not NaN", () => {
    const zero = { count: 0, pct: 0, valuePct: 0 };
    expect(summarize([])).toEqual({ moneyIn: 0, moneyOut: 0, spend: 0, net: 0, count: 0, progress: { auto: zero, tagged: zero, review: zero } });
  });
  it("all-low input gives 0% auto-done and everything in review", () => {
    const s0 = summarize([tx({ amount: -10, confidence: "low" }), tx({ amount: -20, confidence: "low" })]);
    expect(s0.progress.auto.pct).toBe(0);
    expect(s0.progress.auto.valuePct).toBe(0);
    expect(s0.progress.review.count).toBe(2);
  });
  it("sums stay exact for paise-like decimals", () => {
    const s1 = summarize(Array.from({ length: 10 }, () => tx({ amount: -0.1 })));
    expect(s1.moneyOut).toBeCloseTo(1, 10);
  });
});

describe("byCategory", () => {
  it("excludes credits and non-spend, sorts by amount desc, and sums exactly", () => {
    const r = byCategory([
      tx({ amount: -100, category: "Groceries" }),
      tx({ amount: -300, category: "Food & Dining" }),
      tx({ amount: -50, category: "Groceries" }),
      tx({ amount: -999, category: "Transfers" }),
      tx({ amount: 500, category: "Groceries" }),
    ]);
    expect(r).toEqual([
      { category: "Food & Dining", amount: 300, count: 1 },
      { category: "Groceries", amount: 150, count: 2 },
    ]);
  });
  it("[] for empty input", () => expect(byCategory([])).toEqual([]));
  it("total across categories equals summarize().spend", () => {
    const d = [tx({ amount: -123.45, category: "Health" }), tx({ amount: -10, category: "Cash" }), tx({ amount: -5, category: "Income" })];
    expect(byCategory(d).reduce((s, c) => s + c.amount, 0)).toBeCloseTo(summarize(d).spend, 6);
  });
});

describe("topPayees", () => {
  it("groups by payeeKey, only debits, sorted and limited", () => {
    const d = [
      tx({ amount: -100, payeeKey: "a", description: "A" }),
      tx({ amount: -200, payeeKey: "a", description: "A" }),
      tx({ amount: -250, payeeKey: "b", description: "B" }),
      tx({ amount: 900, payeeKey: "c", description: "C" }),
    ];
    const r = topPayees(d, 1);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ label: "A", amount: 300, count: 2 });
    expect(topPayees(d)).toHaveLength(2);
  });
});

describe("recurring", () => {
  const rec = (month: string, amount: number, key = "vpa:netflix@x", extra: Partial<Enriched> = {}) =>
    tx({ amount, date: `2026-${month}-03`, payeeKey: key, description: "Netflix", category: "Entertainment & Subscriptions", ...extra });

  it("detects same payee with similar amounts in >= 2 months", () => {
    const r = recurring([rec("09", -649), rec("10", -649), rec("11", -649)]);
    expect(r).toHaveLength(1);
    expect(r[0]).toMatchObject({ payeeKey: "vpa:netflix@x", typical: 649, months: 3, lastDate: "2026-11-03", label: "Netflix" });
  });
  it("requires >= 2 distinct months (two payments in one month is not recurring)", () => {
    expect(recurring([rec("11", -649), tx({ amount: -649, date: "2026-11-20", payeeKey: "vpa:netflix@x" })])).toEqual([]);
    expect(recurring([rec("11", -649)])).toEqual([]);
  });
  it("accepts amounts within +-15% of the median", () => {
    expect(recurring([rec("10", -1000), rec("11", -1150)])).toHaveLength(1);
  });
  it("boundary: exactly 15% off the median is accepted, just beyond is not", () => {
    // median of [100, 115, 130] = 115; 100 and 130 are exactly 15 away (13.04%), fine
    const ok = recurring([rec("09", -100), rec("10", -115), rec("11", -130)]);
    expect(ok[0].months).toBe(3);
    // median 200; 170 is exactly 15% under -> accepted; 169 is not
    expect(recurring([rec("09", -170), rec("10", -200), rec("11", -200)])[0].months).toBe(3);
    expect(recurring([rec("09", -169), rec("10", -200), rec("11", -200)])[0].months).toBe(2);
  });
  it("rejects wildly varying amounts (e.g. a food-delivery app)", () => {
    expect(recurring([rec("09", -200), rec("10", -900), rec("11", -2000)])).toEqual([]);
  });
  it("ignores credits, Cash and Fees & Charges", () => {
    expect(recurring([rec("10", 500), rec("11", 500)])).toEqual([]);
    expect(recurring([rec("10", -500, "atm", { category: "Cash" }), rec("11", -500, "atm", { category: "Cash" })])).toEqual([]);
    expect(recurring([rec("10", -50, "fee", { category: "Fees & Charges" }), rec("11", -50, "fee", { category: "Fees & Charges" })])).toEqual([]);
  });
  it("keeps different payees separate and sorts by typical amount desc", () => {
    const r = recurring([rec("10", -100, "p1"), rec("11", -100, "p1"), rec("10", -5000, "p2"), rec("11", -5000, "p2")]);
    expect(r.map((x) => x.payeeKey)).toEqual(["p2", "p1"]);
  });
  it("same month in different years counts as different months", () => {
    expect(recurring([rec("11", -100), tx({ amount: -100, date: "2025-11-03", payeeKey: "vpa:netflix@x" })])).toHaveLength(1);
  });
  it("[] for empty input", () => expect(recurring([])).toEqual([]));
});

describe("smallLeakage", () => {
  const d = [
    tx({ amount: -20, category: "Food & Dining", confidence: "low" }),
    tx({ amount: -200, category: "Food & Dining", confidence: "medium" }),
    tx({ amount: -200.01, category: "Food & Dining" }),
    tx({ amount: -150, category: "Transfers" }),
    tx({ amount: 50, category: "Food & Dining" }),
    tx({ amount: -75, category: "Groceries", confidence: "low" }),
  ];
  it("counts debits <= threshold (default 200), excluding credits and non-spend", () => {
    // Medium (-200) now counts as needing review too (requirement change)
    expect(smallLeakage(d)).toEqual({ count: 3, amount: 295, toReview: 3 });
  });
  it("threshold is configurable", () => {
    expect(smallLeakage(d, 50)).toEqual({ count: 1, amount: 20, toReview: 1 });
    expect(smallLeakage(d, 1000).count).toBe(4);
  });
  it("empty", () => expect(smallLeakage([])).toEqual({ count: 0, amount: 0, toReview: 0 }));
});

describe("memoryJoggers", () => {
  it("always includes a weekday joggers entry", () => {
    const j = memoryJoggers(tx({ amount: -1000, date: "2026-11-05" }), []);
    expect(j[0].kind).toBe("weekday");
    expect(j[0].text).toMatch(/Thursday/);
  });

  it("sameDay: lists up to 3 high-confidence debits from the same day, largest first, excluding itself", () => {
    const target = tx({ amount: -40, confidence: "low", description: "QR", payeeKey: "q" });
    const others = [
      tx({ amount: -240, description: "Uber" }),
      tx({ amount: -560, description: "PVR" }),
      tx({ amount: -100, description: "Chai" }),
      tx({ amount: -90, description: "Extra" }),
      tx({ amount: -5000, description: "OtherDay", date: "2026-11-06" }),
      tx({ amount: -700, description: "LowConf", confidence: "low" }),
      tx({ amount: 300, description: "Credit" }),
    ];
    const j = memoryJoggers(target, [target, ...others]).find((x) => x.kind === "sameDay")!;
    expect(j.text).toBe("Same day: PVR ₹560, Uber ₹240, Chai ₹100");
  });

  it("sameDay is omitted when nothing else happened that day", () => {
    const t = tx({ amount: -40 });
    expect(memoryJoggers(t, [t]).some((x) => x.kind === "sameDay")).toBe(false);
  });

  it("history: counts payee payments with average, only when paid more than once", () => {
    const a = tx({ amount: -20, payeeKey: "q1", confidence: "low" });
    const b = tx({ amount: -40, payeeKey: "q1", date: "2026-11-06", confidence: "low" });
    const c = tx({ amount: -60, payeeKey: "q1", date: "2026-11-07", confidence: "low" });
    const j = memoryJoggers(a, [a, b, c]).find((x) => x.kind === "history")!;
    expect(j.text).toContain("3 times");
    expect(j.text).toContain("avg ₹40");
    expect(memoryJoggers(a, [a]).some((x) => x.kind === "history")).toBe(false);
  });

  it("history mentions an earlier user-tagged name for the same payee", () => {
    const a = tx({ amount: -20, payeeKey: "q1", confidence: "low" });
    const b = tx({ amount: -40, payeeKey: "q1", date: "2026-11-06", source: "user", description: "Raju Tea" });
    expect(memoryJoggers(a, [a, b]).find((x) => x.kind === "history")!.text).toContain("“Raju Tea”");
  });

  it("history excludes credits from the same payee", () => {
    const a = tx({ amount: -20, payeeKey: "q1" });
    const cr = tx({ amount: 500, payeeKey: "q1" });
    expect(memoryJoggers(a, [a, cr]).some((x) => x.kind === "history")).toBe(false);
  });

  it("pattern: small payment hint for <= 200, round amount hint for multiples of 500, none otherwise", () => {
    expect(memoryJoggers(tx({ amount: -60 }), []).find((x) => x.kind === "pattern")!.text).toMatch(/Small payment/);
    expect(memoryJoggers(tx({ amount: -200 }), []).find((x) => x.kind === "pattern")!.text).toMatch(/Small payment/);
    expect(memoryJoggers(tx({ amount: -1500 }), []).find((x) => x.kind === "pattern")!.text).toMatch(/Round amount/);
    expect(memoryJoggers(tx({ amount: -1234 }), []).some((x) => x.kind === "pattern")).toBe(false);
    expect(memoryJoggers(tx({ amount: -400 }), []).some((x) => x.kind === "pattern")).toBe(false);
  });

  it("no pattern hint for credits", () => {
    expect(memoryJoggers(tx({ amount: 500 }), []).some((x) => x.kind === "pattern")).toBe(false);
    expect(memoryJoggers(tx({ amount: 60 }), []).some((x) => x.kind === "pattern")).toBe(false);
  });
});

describe("reviewGroups", () => {
  const g = reviewGroups([
    tx({ amount: -60, payeeKey: "out|vpa:tea@ybl", date: "2026-11-09" }),
    tx({ amount: -40, payeeKey: "out|vpa:tea@ybl", date: "2026-11-02" }),
    tx({ amount: -500, payeeKey: "out|name:ravi" }),
    tx({ amount: -30, payeeKey: "out|vpa:tea@ybl", date: "2026-11-05" }),
    tx({ amount: -10, payeeKey: "out|nar:misc" }),
  ]);
  it("one group per payee key, sorted by total value, highest first", () => {
    expect(g.map((x) => x.key)).toEqual(["out|name:ravi", "out|vpa:tea@ybl", "out|nar:misc"]);
  });
  it("count, total and average per group; lines in date order", () => {
    const tea = g[1];
    expect([tea.txns.length, tea.total, tea.average]).toEqual([3, -130, -43.33]);
    expect(tea.txns.map((t) => t.date)).toEqual(["2026-11-02", "2026-11-05", "2026-11-09"]);
  });
  it("ties on value go to the group with more lines", () => {
    const t = reviewGroups([tx({ amount: -100, payeeKey: "a" }), tx({ amount: -50, payeeKey: "b" }), tx({ amount: -50, payeeKey: "b" })]);
    expect(t.map((x) => x.key)).toEqual(["b", "a"]);
  });
  it("empty", () => expect(reviewGroups([])).toEqual([]));
});
