import { describe, expect, it } from "vitest";
import type { Override, QuickNote, RawTxn, Rule } from "../../types";
import { decodeNarration } from "../decode";
import { classify, enrichAll, looksLikePerson, matchNotes, payeeKeyOf, ruleableKey } from "../enrich";

let seq = 0;
const raw = (narration: string, amount: number, date = "2026-11-05", id?: string): RawTxn => ({
  id: id ?? `r${++seq}`,
  date,
  narration,
  amount,
});
const cls = (narration: string, amount: number) => {
  const r = raw(narration, amount);
  return classify(r, decodeNarration(narration));
};
const upi = (name: string, vpa: string, note = "Payment", ifsc = "HDFC0000001") => `UPI-${name}-${vpa}-${ifsc}-434512345678-${note}`;

describe("looksLikePerson", () => {
  it.each(["Rajesh Sharma", "ARJUN K", "Meera", "Priya Menon Nair", "D'Souza"])("%s is a person", (n) =>
    expect(looksLikePerson(n)).toBe(true),
  );
  it.each([
    undefined, "", "ab", "ACME TECHNOLOGIES PVT LTD", "Shree Ganesh General Stores", "Annapurna Hotel",
    "Raju Tea", "Q912345678", "A B C D E", "x".repeat(41), "Cult.fit 24", "Sunrise Enterprises",
  ])("%j is not a person", (n) => expect(looksLikePerson(n as string | undefined)).toBe(false));
});

describe("payeeKeyOf", () => {
  it("prefers VPA", () => {
    const d = decodeNarration(upi("RAJU TEA", "q912345678@ybl"));
    const k = payeeKeyOf(raw("x", -10), d);
    expect(k.key).toBe("out|vpa:q912345678@ybl");
    expect(k.label).toBe("Raju Tea (q912345678@ybl)");
  });
  it("VPA without a name labels with the VPA", () => {
    const d = decodeNarration("UPI-9876543210@ibl-SBIN0000001-434512345678-NA");
    expect(payeeKeyOf(raw("x", -10), d)).toEqual({ key: "out|vpa:9876543210@ibl", label: "9876543210@ibl" });
  });
  it("falls back to lower-cased payee name", () => {
    const d = decodeNarration("IMPS-412345678901-PRIYA MENON-HDFC-XXXXXXX5678-Trip share");
    expect(payeeKeyOf(raw("x", -10), d)).toEqual({ key: "out|name:priya menon", label: "Priya Menon" });
  });
  it("falls back to a digit-free narration key", () => {
    const r = raw("XX 12 YY 34", -10);
    const k = payeeKeyOf(r, decodeNarration(r.narration));
    expect(k.key).toMatch(/^out\|nar:/);
    expect(k.key).not.toMatch(/\d/);
  });
  it("separates directions so a rule for paying someone never relabels money they send you", () => {
    const d = decodeNarration(upi("RAJU TEA", "q912345678@ybl"));
    expect(payeeKeyOf(raw("x", -10), d).key).not.toBe(payeeKeyOf(raw("x", 10), d).key);
  });
  it("flags generic narration keys as not ruleable", () => {
    expect(ruleableKey("out|nar:")).toBe(false);
    expect(ruleableKey("out|vpa:q912345678@ybl")).toBe(true);
  });
  it("is stable across amounts and refs for the same VPA", () => {
    const a = payeeKeyOf(raw(upi("A", "x.y@ybl"), -1), decodeNarration(upi("A", "x.y@ybl")));
    const b = payeeKeyOf(raw(upi("A", "x.y@ybl", "Other"), -999), decodeNarration(upi("A", "x.y@ybl", "Other")));
    expect(a.key).toBe(b.key);
  });
});

describe("classify: known merchants", () => {
  it("Swiggy via VPA is high confidence Food & Dining with a reason mentioning the VPA", () => {
    const c = cls(upi("SWIGGY", "swiggy.in@icici", "Payment", "ICIC0DC0099"), -349);
    expect(c).toMatchObject({ description: "Swiggy", category: "Food & Dining", confidence: "high", source: "merchant" });
    expect(c.reason).toContain("swiggy.in@icici");
  });
  it("includes a meaningful UPI note in the description", () => {
    expect(cls(upi("UBER INDIA", "uber.rides@hdfcbank", "Uber trip"), -200).description).toBe("Uber (trip)");
  });
  it("POS DMart narration match is high (multi-word) and Groceries", () => {
    const c = cls("POS 416021XXXXXX1234 DMART AVENUE SUPERMARTS", -3870);
    expect(c.category).toBe("Groceries");
    expect(c.confidence).toBe("high");
  });
  it("Netflix, LIC, Bajaj Finance map to expected categories", () => {
    expect(cls(upi("NETFLIX", "netflixupi.payu@hdfcbank", "Netflix subscription"), -649).category).toBe("Entertainment & Subscriptions");
    expect(cls(upi("LIC OF INDIA", "licindia.bbps@hdfcbank", "Premium"), -4210).category).toBe("Insurance");
    expect(cls("ACH D- BAJAJ FINANCE LTD-12345678", -6450).category).toBe("EMI & Loans");
  });
  it("Zerodha is Investments", () => {
    expect(cls(upi("ZERODHA BROKING LTD", "zerodha.rzp@hdfcbank"), -15000).category).toBe("Investments");
  });
  it("merchant credit is a refund, not spend", () => {
    const c = cls(upi("AMAZON PAY", "amazonpay@apl", "Refund"), 1299);
    expect(c.category).toBe("Income");
    expect(c.description).toMatch(/^Refund/);
    expect(c.confidence).toBe("high");
  });
});

describe("classify: false-positive guards", () => {
  it("alice@okaxis is NOT LIC; it is treated as a person", () => {
    const c = cls("UPI-ALICE FERNANDES-alice@okaxis-UTIB0000100-434512345678-Lunch", -300);
    expect(c.description).not.toMatch(/LIC/);
    expect(c.source).toBe("p2p");
    expect(c.category).toBe("Food & Dining");
  });
  it("bajaj.rahul@okaxis is NOT Bajaj Finance", () => {
    const c = cls("UPI-RAHUL BAJAJ-bajaj.rahul@okaxis-UTIB0000100-434512345678-Payment", -500);
    expect(c.description).not.toMatch(/Bajaj Finance/);
    expect(c.category).not.toBe("EMI & Loans");
    expect(c.source).toBe("p2p");
  });
  // KNOWN LIMITATION (merchants.ts findMerchant name branch): short brand words like "ola" match a
  // person's first name even when the VPA is clearly personal.
  it("a person named Ola is not the cab company when paid via a personal VPA", () => {
    const c = cls("UPI-OLA SMITH-ola.smith@okicici-ICIC0000001-434512345678-Payment", -100);
    expect(c.category).not.toBe("Transport");
  });
});

describe("classify: QR local shops", () => {
  it.each([
    ["PhonePe", "q912345678@ybl", "YESB0YBLUPI"],
    ["Paytm", "paytmqr2810050501011abcd@paytm", "PYTM0123456"],
    ["BharatPe", "bharatpe.9071234567@yesbankltd", "YESB0YESBNK"],
    ["GPay biz", "gpay-11234567890@okbizaxis", "UTIB0000100"],
  ])("%s QR VPA (no name) -> low confidence with suggestions", (_p, vpa, ifsc) => {
    const c = cls(`UPI-${vpa}-${ifsc}-434512345678-Payment`, -60);
    expect(c.confidence).toBe("low");
    expect(c.category).toBe("Uncategorised");
    expect(c.suggestions.length).toBeGreaterThanOrEqual(3);
    expect(c.suggestions).toContain("Food & Dining");
    expect(c.reason).toMatch(/Merchant QR/);
  });
  it("small QR payment reason hints at tea/snacks; large one does not", () => {
    expect(cls(upi("X", "q912345678@ybl"), -40).reason).toMatch(/tea or snacks/);
    expect(cls(upi("X", "q912345678@ybl"), -4000).reason).not.toMatch(/tea or snacks/);
  });
  it("QR with a person-like name is still a low-confidence shop", () => {
    const c = cls(upi("RAJU", "q912345678@ybl"), -30);
    expect(c.confidence).toBe("low");
    expect(c.description).toBe("Raju (local shop)");
  });
  it("QR with no name gives a provider-based description", () => {
    expect(cls("UPI-q912345678@ybl-YESB0YBLUPI-434512345678-Payment", -30).description).toBe("Local shop (PhonePe QR)");
  });
  it("amount buckets change suggestion order", () => {
    expect(cls(upi("X", "q912345678@ybl"), -50).suggestions[0]).toBe("Food & Dining");
    expect(cls(upi("X", "q912345678@ybl"), -5000).suggestions[0]).toBe("Shopping");
  });
});

describe("classify: business-name hints", () => {
  it("STORES -> Groceries (medium)", () => {
    const c = cls(upi("SHREE GANESH GENERAL STORES", "paytmqr2810050501011abcd@paytm", "Payment", "PYTM0123456"), -436);
    expect(c).toMatchObject({ category: "Groceries", confidence: "medium", source: "pattern" });
    expect(c.reason).toMatch(/Paytm QR/);
  });
  it("HOTEL -> Food & Dining (medium) with the hint category first in suggestions", () => {
    const c = cls(upi("ANNAPURNA HOTEL", "q712345678@ybl", "Payment", "YESB0YBLUPI"), -240);
    expect(c).toMatchObject({ category: "Food & Dining", confidence: "medium" });
    expect(c.suggestions[0]).toBe("Food & Dining");
    expect(c.suggestions).toHaveLength(4);
  });
  it("medical / petrol / salon hints", () => {
    expect(cls(upi("CITY MEDICALS", "q712345678@ybl"), -300).category).toBe("Health");
    expect(cls(upi("HP PETROL PUMP", "q712345678@ybl"), -500).category).toBe("Transport");
    expect(cls(upi("GLOW UNISEX SALON", "q712345678@ybl"), -500).category).toBe("Personal Care");
  });
  it("hints are not applied to credits", () => {
    expect(cls(upi("SOME HOTEL", "q712345678@ybl"), 500).category).not.toBe("Food & Dining");
  });
});

describe("classify: person to person", () => {
  it("phone-number VPA, no name -> Paid to a contact (Transfers, medium)", () => {
    const c = cls("UPI-9876543210@ibl-SBIN0000001-434512345678-NA", -4000);
    expect(c).toMatchObject({ category: "Transfers", confidence: "medium", source: "p2p", description: "Paid to a contact" });
  });
  it("person name with a normal VPA -> Paid to <Name>", () => {
    const c = cls("UPI-ARJUN K-arjunk.97@okaxis-UTIB0000100-434512345678-Payment", -300);
    expect(c).toMatchObject({ category: "Transfers", source: "p2p", description: "Paid to Arjun K" });
  });
  it("UPI note RENT -> Rent category", () => {
    const c = cls("UPI-RAJESH SHARMA-rajesh.sharma77@okhdfcbank-HDFC0001234-434512345678-RENT", -28000);
    expect(c).toMatchObject({ category: "Rent", confidence: "medium", source: "p2p" });
    expect(c.suggestions[0]).toBe("Rent");
  });
  it("note hints: dinner -> Food & Dining, maid -> Personal Care", () => {
    expect(cls("UPI-MEERA NAIR-9845012345@ybl-SBIN0000001-434512345678-Dinner split", -850).category).toBe("Food & Dining");
    expect(cls("UPI-LATA-9845012345@ybl-SBIN0000001-434512345678-maid", -3000).category).toBe("Personal Care");
  });
  it("incoming P2P is Transfers (not Income)", () => {
    const c = cls("UPI-SNEHA RAO-sneharao@oksbi-SBIN0000001-434512345678-Movie", 560);
    expect(c).toMatchObject({ category: "Transfers", description: "Received from Sneha Rao" });
  });
  it("P2A marker forces P2P", () => {
    expect(cls("UPI/P2A/434512345678/PRAKASH/stuff/HDFC BANK", -100).source).toBe("p2p");
  });
  it("IMPS to a person is P2P", () => {
    expect(cls("IMPS-412345678901-PRIYA MENON-HDFC-XXXXXXX5678-Trip share", 4200)).toMatchObject({ source: "p2p", description: "Received from Priya Menon" });
  });
});

describe("classify: rails", () => {
  it("ATM -> Cash high", () => {
    expect(cls("ATW-416021XXXXXX1234-S1ANBG12-BANGALORE", -5000)).toMatchObject({ category: "Cash", confidence: "high", source: "rail" });
  });
  it("interest credit -> Income high", () => {
    expect(cls("CREDIT INTEREST CAPITALISED", 312)).toMatchObject({ category: "Income", confidence: "high", description: "Interest credited" });
  });
  it("charges debit -> Fees & Charges high", () => {
    expect(cls("DEBIT CARD ANNUAL FEE CHGS INCL GST", -590)).toMatchObject({ category: "Fees & Charges", confidence: "high" });
  });
  it("charges-looking credit is not Fees & Charges", () => {
    expect(cls("CHARGES REVERSAL", 50).category).not.toBe("Fees & Charges");
  });
  it("salary credit -> Income high and names the employer", () => {
    const c = cls("NEFT CR-CITI0000001-ACME TECHNOLOGIES PVT LTD-SALARY OCT 2026-CITIN123456789", 142500);
    expect(c).toMatchObject({ category: "Income", confidence: "high", source: "rail" });
    expect(c.description).toMatch(/Acme Technologies Pvt Ltd/);
  });
  it("known-merchant NACH (ICICI Pru MF) is identified with high confidence", () => {
    expect(cls("NACH-ICICI PRU MF-SIP-123456789", -10000).confidence).toBe("high");
  });
  it("unknown NACH debit -> EMI & Loans medium, with investment/insurance suggestions", () => {
    const c = cls("NACH-RAMESH ASSOCIATES-123456789", -10000);
    expect(c.category).toBe("EMI & Loans");
    expect(c.confidence).toBe("medium");
    expect(c.suggestions).toContain("Investments");
  });
  it("company NEFT credit -> Income (medium)", () => {
    const c = cls("NEFT CR-HDFC0001234-WIDGETS PVT LTD-INV 42-N1234", 20000);
    expect(c).toMatchObject({ category: "Income", confidence: "medium" });
  });
  it("unidentifiable debit -> Uncategorised low; unidentifiable credit -> Income low", () => {
    expect(cls("MISC ENTRY 77", -100)).toMatchObject({ category: "Uncategorised", confidence: "low", source: "none" });
    expect(cls("MISC ENTRY 77", 100)).toMatchObject({ category: "Income", confidence: "low" });
  });
  it("empty narration still yields a non-empty description", () => {
    expect(cls("", -1).description).toBe("Unknown transaction");
  });
});

describe("classify: refunds", () => {
  it("unknown payee refund credit -> Refund (medium)", () => {
    const c = cls("UPI-LOCAL SHOP-q712345678@ybl-YESB0YBLUPI-434512345678-Refund", 200);
    expect(c.description).toMatch(/Refund/);
    expect(c.category).toBe("Income");
    expect(c.confidence).toBe("medium");
  });
  it("narration-only refund keyword", () => {
    expect(cls("REFUND FOR ORDER 998877", 99).description).toMatch(/^Refund/);
  });
});

describe("matchNotes", () => {
  const note = (id: string, date: string, amount: number, extra: Partial<QuickNote> = {}): QuickNote => ({
    id, date, amount, note: `note ${id}`, createdAt: "2026-11-01T00:00:00Z", ...extra,
  });

  it("matches exact amount within +-2 days", () => {
    const t = raw("x", -60, "2026-11-04", "t1");
    expect(matchNotes([t], [note("n1", "2026-11-03", 60)]).get("t1")?.id).toBe("n1");
    expect(matchNotes([t], [note("n1", "2026-11-02", 60)]).get("t1")?.id).toBe("n1");
  });
  it("does not match beyond 2 days (US5: 3 Nov note vs 6 Nov debit)", () => {
    expect(matchNotes([raw("x", -60, "2026-11-06", "t1")], [note("n1", "2026-11-03", 60)]).size).toBe(0);
  });
  it("amount must match exactly, to the paisa", () => {
    const t = raw("x", -60, "2026-11-03", "t1");
    // Requirement change (Dec 2026): exact amount to the paisa; the old ±₹0.50 tolerance is gone
    expect(matchNotes([t], [note("n1", "2026-11-03", 60)]).size).toBe(1);
    expect(matchNotes([t], [note("n1", "2026-11-03", 60.5)]).size).toBe(0);
    expect(matchNotes([t], [note("n1", "2026-11-03", 59.5)]).size).toBe(0);
    expect(matchNotes([t], [note("n1", "2026-11-03", 60.01)]).size).toBe(0);
    expect(matchNotes([t], [note("n1", "2026-11-03", 60.6)]).size).toBe(0);
    expect(matchNotes([t], [note("n1", "2026-11-03", 61)]).size).toBe(0);
  });
  it("nearest date wins (US5: debits on 3 and 5 Nov for a 3 Nov note)", () => {
    const m = matchNotes([raw("x", -60, "2026-11-05", "late"), raw("x", -60, "2026-11-03", "early")], [note("n1", "2026-11-03", 60)]);
    expect([...m.keys()]).toEqual(["early"]);
  });
  it("a note matches at most one transaction and a txn at most one note", () => {
    const txns = [raw("x", -60, "2026-11-03", "a"), raw("x", -60, "2026-11-03", "b")];
    expect(matchNotes(txns, [note("n1", "2026-11-03", 60)]).size).toBe(1);
    const two = matchNotes(txns, [note("n1", "2026-11-03", 60), note("n2", "2026-11-03", 60)]);
    expect(two.size).toBe(2);
    expect(new Set([...two.values()].map((n) => n.id)).size).toBe(2);
    expect(matchNotes([txns[0]], [note("n1", "2026-11-03", 60), note("n2", "2026-11-03", 60)]).size).toBe(1);
  });
  it("never matches credits", () => {
    expect(matchNotes([raw("x", 60, "2026-11-03", "c")], [note("n1", "2026-11-03", 60)]).size).toBe(0);
  });
  it("handles empty inputs", () => {
    expect(matchNotes([], []).size).toBe(0);
    expect(matchNotes([raw("x", -1, "2026-11-03")], []).size).toBe(0);
    expect(matchNotes([], [note("n1", "2026-11-03", 60)]).size).toBe(0);
  });
  it("matches across a month boundary", () => {
    expect(matchNotes([raw("x", -60, "2026-12-01", "t")], [note("n1", "2026-11-30", 60)]).size).toBe(1);
  });  it("one candidate line: a sure match (not ambiguous)", () => {
    expect(matchNotes([raw("x", -60, "2026-11-04", "t")], [note("n1", "2026-11-03", 60)]).get("t")?.ambiguous).toBe(false);
  });
  it("2+ candidates: the closest date is suggested and flagged ambiguous", () => {
    const m = matchNotes([raw("x", -60, "2026-11-05", "far"), raw("x", -60, "2026-11-04", "near")], [note("n1", "2026-11-03", 60)]);
    expect([...m.keys()]).toEqual(["near"]);
    expect(m.get("near")?.ambiguous).toBe(true);
  });
  it("a second note can't make the leftover line look sure: both stay ambiguous", () => {
    const m = matchNotes([raw("x", -60, "2026-11-03", "a"), raw("x", -60, "2026-11-03", "b")], [note("n1", "2026-11-03", 60), note("n2", "2026-11-03", 60)]);
    expect([...m.values()].map((n) => n.ambiguous)).toEqual([true, true]);
  });
  it("a different amount nearby does not make a match ambiguous", () => {
    expect(matchNotes([raw("x", -60, "2026-11-03", "t"), raw("x", -61, "2026-11-03", "u")], [note("n1", "2026-11-03", 60)]).get("t")?.ambiguous).toBe(false);
  });
});

describe("enrichAll: Quick Capture confidence", () => {
  const n1: QuickNote = { id: "n1", date: "2026-11-03", amount: 60, note: "chai", category: "Food & Dining", createdAt: "" };
  it("one candidate with a category: High, done", () => {
    const [e] = enrichAll([raw("x", -60, "2026-11-03", "t")], { notes: [n1] });
    expect([e.confidence, e.source, e.description]).toEqual(["high", "note", "chai"]);
  });
  it("two candidates: the closest gets the note at Medium and goes to Review; the other is untouched", () => {
    const es = enrichAll([raw("x", -60, "2026-11-03", "near"), raw("x", -60, "2026-11-05", "far")], { notes: [n1] });
    const near = es.find((e) => e.id === "near")!;
    expect([near.confidence, near.source, near.noteId]).toEqual(["medium", "note", "n1"]);
    expect(near.reason).toMatch(/please confirm/);
    expect(es.find((e) => e.id === "far")!.noteId).toBeUndefined();
  });
});

describe("enrichAll: precedence", () => {
  const swiggy = raw(upi("SWIGGY", "swiggy.in@icici", "Payment", "ICIC0DC0099"), -300, "2026-11-05", "tx1");
  const qr = raw(upi("X", "q912345678@ybl", "Payment", "YESB0YBLUPI"), -60, "2026-11-05", "tx2");
  const qrKey = "out|vpa:q912345678@ybl";
  const rule: Rule = { id: "r1", payeeKey: "out|vpa:swiggy.in@icici", payeeLabel: "Swiggy", description: "My Rule", category: "Shopping", createdAt: "" };
  const qrRule: Rule = { id: "r2", payeeKey: qrKey, payeeLabel: "Raju", description: "Raju Tea", category: "Food & Dining", createdAt: "" };
  const qn = (id: string, amount: number, extra: Partial<QuickNote> = {}): QuickNote => ({ id, date: "2026-11-05", amount, note: "chai with Ravi", createdAt: "", ...extra });
  const ov = (m: Record<string, Override>) => new Map(Object.entries(m));
  const ai = (id: string) => new Map([[id, { description: "AI Tea", category: "Food & Dining" as const }]]);

  it("base classification when no context", () => {
    const [e] = enrichAll([swiggy]);
    expect(e).toMatchObject({ description: "Swiggy", source: "merchant", payeeKey: "out|vpa:swiggy.in@icici" });
    expect(e.decoded.vpa).toBe("swiggy.in@icici");
    expect(e.userNote).toBeUndefined();
  });
  it("keeps raw fields", () => {
    const [e] = enrichAll([swiggy]);
    expect(e).toMatchObject({ id: "tx1", date: "2026-11-05", amount: -300, narration: swiggy.narration });
  });
  it("rule beats base", () => {
    const [e] = enrichAll([swiggy], { rules: [rule] });
    expect(e).toMatchObject({ description: "My Rule", category: "Shopping", confidence: "high", source: "rule" });
    expect(e.reason).toContain("Swiggy");
  });
  it("rule applies to low-confidence lines and lifts them to high", () => {
    const [e] = enrichAll([qr], { rules: [qrRule] });
    expect(e).toMatchObject({ description: "Raju Tea", confidence: "high", source: "rule" });
  });
  it("note beats rule", () => {
    const [e] = enrichAll([swiggy], { rules: [rule], notes: [qn("n", 300)] });
    expect(e).toMatchObject({ description: "chai with Ravi", source: "note", confidence: "high", userNote: "chai with Ravi" });
  });
  it("note's own category beats the underlying one; otherwise inherits a known category", () => {
    expect(enrichAll([swiggy], { notes: [qn("n", 300, { category: "Groceries" })] })[0].category).toBe("Groceries");
    expect(enrichAll([swiggy], { notes: [qn("n", 300)] })[0].category).toBe("Food & Dining");
  });
  it("note on an unidentified line without category -> Uncategorised, medium", () => {
    const [e] = enrichAll([qr], { notes: [qn("n", 60)] });
    expect(e).toMatchObject({ category: "Uncategorised", confidence: "medium", source: "note" });
  });
  it("note with category on an unidentified line -> high", () => {
    const [e] = enrichAll([qr], { notes: [qn("n", 60, { category: "Food & Dining" })] });
    expect(e).toMatchObject({ category: "Food & Dining", confidence: "high" });
  });
  it("user override beats note, rule and AI", () => {
    const [e] = enrichAll([swiggy], {
      rules: [rule],
      notes: [qn("n", 300)],
      ai: ai("tx1"),
      overrides: ov({ tx1: { description: "Manual", category: "Health" } }),
    });
    expect(e).toMatchObject({ description: "Manual", category: "Health", source: "user", confidence: "high", reason: "Set by you" });
  });
  it("tagging a payee's group (a rule) never overwrites a manual edit on one of its lines", () => {
    const qr2 = raw(upi("X", "q912345678@ybl", "Payment", "YESB0YBLUPI"), -80, "2026-11-06", "tx3");
    const [a, b] = enrichAll([qr, qr2], { rules: [qrRule], overrides: ov({ tx2: { description: "Medicine", category: "Health" } }) });
    expect([a.description, a.category, a.source]).toEqual(["Medicine", "Health", "user"]);
    expect([b.description, b.category, b.source]).toEqual(["Raju Tea", "Food & Dining", "rule"]);
  });
  it("override only affects its own transaction id", () => {
    const out = enrichAll([swiggy, qr], { overrides: ov({ tx1: { description: "Manual", category: "Health" } }) });
    expect(out[1].source).not.toBe("user");
  });
  it("AI applies to low only, capped at medium, and is marked as ai", () => {
    const [e] = enrichAll([qr], { ai: ai("tx2") });
    expect(e).toMatchObject({ description: "AI Tea", category: "Food & Dining", confidence: "medium", source: "ai" });
    expect(e.reason).toMatch(/^AI suggestion/);
  });
  it("AI is ignored when base is medium or high", () => {
    const [e] = enrichAll([swiggy], { ai: ai("tx1") });
    expect(e.source).toBe("merchant");
    const med = raw(upi("ANNAPURNA HOTEL", "q712345678@ybl"), -240, "2026-11-05", "tx3");
    expect(enrichAll([med], { ai: ai("tx3") })[0].source).toBe("pattern");
  });
  it("rule beats AI", () => {
    const [e] = enrichAll([qr], { rules: [qrRule], ai: ai("tx2") });
    expect(e.source).toBe("rule");
  });
  it("credits never receive a Quick Capture note", () => {
    const credit = raw("UPI-SNEHA RAO-sneharao@oksbi-SBIN0000001-434512345678-Movie", 560, "2026-11-05", "cr1");
    const [e] = enrichAll([credit], { notes: [qn("n", 560)] });
    expect(e.source).not.toBe("note");
  });
  it("is pure: does not mutate inputs and is repeatable", () => {
    const input = [swiggy, qr];
    const snapshot = JSON.stringify(input);
    const a = enrichAll(input, { rules: [rule] });
    const b = enrichAll(input, { rules: [rule] });
    expect(JSON.stringify(input)).toBe(snapshot);
    expect(a).toEqual(b);
  });
  it("returns [] for empty input", () => {
    expect(enrichAll([])).toEqual([]);
  });
  it("every enriched row has non-empty description, reason and a category", () => {
    for (const e of enrichAll([swiggy, qr, raw("", -1), raw("???", 5), raw("   ", -3)])) {
      expect(e.description).toBeTruthy();
      expect(e.category).toBeTruthy();
      expect(e.reason).toBeTruthy();
    }
  });
});
