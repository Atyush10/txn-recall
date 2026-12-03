import { describe, expect, it } from "vitest";
import { detectLayout, parseAmount, parseDate, parseStatement, splitCsv } from "../parse";

describe("splitCsv", () => {
  it("splits simple rows", () => {
    expect(splitCsv("a,b,c\n1,2,3")).toEqual([["a", "b", "c"], ["1", "2", "3"]]);
  });
  it("keeps commas inside quoted fields", () => {
    expect(splitCsv('a,"x, y",c')).toEqual([["a", "x, y", "c"]]);
  });
  it("unescapes doubled quotes", () => {
    expect(splitCsv('a,"say ""hi""",c')).toEqual([["a", 'say "hi"', "c"]]);
  });
  it("keeps newlines inside quoted fields", () => {
    expect(splitCsv('a,"l1\nl2",c\nd,e,f')).toEqual([["a", "l1\nl2", "c"], ["d", "e", "f"]]);
  });
  it("handles CRLF and lone CR line endings", () => {
    expect(splitCsv("a,b\r\n1,2\r\n3,4")).toEqual([["a", "b"], ["1", "2"], ["3", "4"]]);
    expect(splitCsv("a,b\r1,2")).toEqual([["a", "b"], ["1", "2"]]);
  });
  it("strips a UTF-8 BOM", () => {
    expect(splitCsv("﻿Date,Narration")[0][0]).toBe("Date");
  });
  it("trims cells and preserves empty cells", () => {
    expect(splitCsv(" a , ,c ")).toEqual([["a", "", "c"]]);
  });
  it("returns [] for empty input and handles a trailing newline", () => {
    expect(splitCsv("")).toEqual([]);
    expect(splitCsv("a,b\n")).toEqual([["a", "b"]]);
  });
  it("emits blank lines as single empty-cell rows", () => {
    expect(splitCsv("a\n\nb")).toEqual([["a"], [""], ["b"]]);
  });
});

describe("parseDate", () => {
  it.each([
    ["05/11/26", "2026-11-05"],
    ["05/11/2026", "2026-11-05"],
    ["5/1/2026", "2026-01-05"],
    ["05-11-2026", "2026-11-05"],
    ["05.11.2026", "2026-11-05"],
    ["5 Nov 2026", "2026-11-05"],
    ["05-Nov-26", "2026-11-05"],
    ["05-Nov-2026", "2026-11-05"],
    ["5 November 2026", "2026-11-05"],
    ["05 Sept 2026", "2026-09-05"],
    ["2026-11-05", "2026-11-05"],
    ["2026-11-05 10:30:00", "2026-11-05"],
    ["  05/11/2026  ", "2026-11-05"],
    ["29/02/2028", "2028-02-29"],
  ])("parses %s -> %s", (raw, iso) => {
    expect(parseDate(raw)).toBe(iso);
  });

  it.each([
    "31/02/2026", "29/02/2026", "32/01/2026", "00/01/2026", "10/13/2026", "31/04/2026",
    "", "   ", "abc", "Date", "5 Foo 2026", "2026-02-30",
  ])("rejects %j", (raw) => {
    expect(parseDate(raw)).toBeNull();
  });

  it("assumes day-first for ambiguous dates", () => {
    expect(parseDate("03/04/2026")).toBe("2026-04-03");
  });
});

describe("parseAmount", () => {
  it.each([
    ["1,23,456.78", 123456.78],
    ["₹ 250", 250],
    ["₹1,000", 1000],
    ["Rs. 99.50", 99.5],
    ["INR 75", 75],
    ["(500.00)", -500],
    ["250.00 Dr", -250],
    ["250.00 DR", -250],
    ["250 Dr.", -250],
    ["250 Cr", 250],
    ["-120", -120],
    ["0.00", 0],
    ["12,34,567", 1234567],
  ])("parses %j -> %d", (raw, n) => {
    expect(parseAmount(raw)).toBeCloseTo(n, 2);
  });

  it.each(["", "   ", "-", "--", "abc", "N/A"])("returns null for %j", (raw) => {
    expect(parseAmount(raw)).toBeNull();
  });

  it("returns null for null/undefined input", () => {
    expect(parseAmount(null as unknown as string)).toBeNull();
    expect(parseAmount(undefined as unknown as string)).toBeNull();
  });
});

const hdfcHeader = "Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance";

describe("detectLayout", () => {
  it("detects HDFC and reports the header row index", () => {
    const rows = splitCsv(`Some bank\n\n${hdfcHeader}\n01/11/26,x,1,01/11/26,10,,90`);
    const l = detectLayout(rows)!;
    expect(l.bank).toBe("HDFC Bank");
    expect(l.headerRow).toBe(2);
    expect(l.date).toBe(0);
    expect(l.narration).toBe(1);
    expect(l.debit).toBe(4);
    expect(l.credit).toBe(5);
    expect(l.balance).toBe(6);
  });
  it("returns null when nothing looks like a header", () => {
    expect(detectLayout(splitCsv("foo,bar\n1,2"))).toBeNull();
    expect(detectLayout([])).toBeNull();
  });
  it("requires an amount source (debit+credit or amount)", () => {
    expect(detectLayout(splitCsv("Date,Narration,Balance\n01/01/26,x,5"))).toBeNull();
  });
  it("only scans the first 40 rows for a header", () => {
    const filler = Array.from({ length: 41 }, (_, i) => `junk${i}`).join("\n");
    expect(detectLayout(splitCsv(`${filler}\n${hdfcHeader}`))).toBeNull();
  });
});

describe("parseStatement: bank layouts", () => {
  it("HDFC: debit/credit columns, value date not used as txn date, ref and balance captured", () => {
    const csv = [
      hdfcHeader,
      "05/11/26,UPI-SWIGGY-swiggy@icici-ICIC0DC0099-111111111111-Payment,0000123,06/11/26,250.00,,9750.00",
      "07/11/26,NEFT CR-ACME-SALARY,N1,07/11/26,,50000.00,59750.00",
    ].join("\n");
    const r = parseStatement(csv);
    expect(r.bank).toBe("HDFC Bank");
    expect(r.txns).toHaveLength(2);
    expect(r.txns[0]).toMatchObject({ date: "2026-11-05", amount: -250, balance: 9750 });
    expect(r.txns[0].ref).toBe("0000123");
    expect(r.txns[1]).toMatchObject({ date: "2026-11-07", amount: 50000 });
  });

  it("SBI: Txn Date used, Description column used, Dr/Cr columns, Indian grouping", () => {
    const csv = [
      "Txn Date,Value Date,Description,Ref No./Cheque No.,Debit,Credit,Balance",
      '5 Nov 2026,6 Nov 2026,"TO TRANSFER-UPI/DR/1/NAME, X/SBIN/a@b/note",,"1,250.00",,"8,750.00"',
      '8 Nov 2026,8 Nov 2026,BY TRANSFER-SALARY,,,"2,00,000.00","2,08,750.00"',
    ].join("\n");
    const r = parseStatement(csv);
    expect(r.bank).toBe("State Bank of India");
    expect(r.txns.map((t) => t.amount)).toEqual([-1250, 200000]);
    expect(r.txns[0].date).toBe("2026-11-05");
    expect(r.txns[0].narration).toContain("NAME, X");
    expect(r.txns[1].balance).toBe(208750);
  });

  it("ICICI: Transaction Date preferred over Value Date, Remarks as narration, INR-suffixed headers", () => {
    const csv = [
      "S No.,Value Date,Transaction Date,Cheque Number,Transaction Remarks,Withdrawal Amount (INR ),Deposit Amount (INR ),Balance (INR )",
      "1,06/11/2026,05/11/2026,,UPI/111111111111/chai/q1@ybl/Yes Bank,40.00,0.00,1000.00",
      "2,07/11/2026,07/11/2026,,NEFT-ACME,0.00,500.00,1500.00",
    ].join("\n");
    const r = parseStatement(csv);
    expect(r.bank).toBe("ICICI Bank");
    expect(r.txns).toHaveLength(2);
    expect(r.txns[0]).toMatchObject({ date: "2026-11-05", amount: -40, balance: 1000 });
    expect(r.txns[1].amount).toBe(500);
  });

  it("Axis: PARTICULARS + DR/CR + BAL + SOL", () => {
    const csv = [
      "Tran Date,CHQNO,PARTICULARS,DR,CR,BAL,SOL",
      "05-11-2026,,UPI/P2M/111111111111/BIG BAZAAR/groceries/HDFC,1200.00,,8800.00,123",
      "06-11-2026,,NEFT/ACME/SALARY,,40000.00,48800.00,123",
    ].join("\n");
    const r = parseStatement(csv);
    expect(r.bank).toBe("Axis Bank");
    expect(r.txns.map((t) => t.amount)).toEqual([-1200, 40000]);
    expect(r.txns[0].date).toBe("2026-11-05");
    expect(r.txns[0].balance).toBe(8800);
  });

  it("Kotak/generic with Amount + Dr/Cr column", () => {
    const csv = [
      "Transaction Date,Description,Amount,Dr / Cr,Balance",
      "05/11/2026,Chai,40.00,DR,960.00",
      "06/11/2026,Refund,100.00,CR,1060.00",
    ].join("\n");
    const r = parseStatement(csv);
    expect(r.bank).toBe("Kotak / Generic (Dr-Cr)");
    expect(r.txns.map((t) => t.amount)).toEqual([-40, 100]);
  });

  it("Dr/Cr column accepts Debit/Credit words", () => {
    const csv = ["Date,Narration,Amount,Type", "05/11/2026,A,10,Debit", "05/11/2026,B,20,Credit"].join("\n");
    expect(parseStatement(csv).txns.map((t) => t.amount)).toEqual([-10, 20]);
  });

  it("generic signed Amount column", () => {
    const csv = ["Date,Description,Amount", "05/11/2026,Chai,-40.00", "06/11/2026,Refund,100.00", "07/11/2026,Bill,(250.00)"].join("\n");
    const r = parseStatement(csv);
    expect(r.bank).toBe("Generic");
    expect(r.txns.map((t) => t.amount)).toEqual([-40, 100, -250]);
  });

  it("throws a helpful error for an unrecognised file", () => {
    expect(() => parseStatement("foo,bar\n1,2")).toThrow(/Couldn't recognise this statement/);
    expect(() => parseStatement("foo,bar\n1,2")).toThrow(/Date column/);
    expect(() => parseStatement("")).toThrow(/recognise/);
  });

  it("throws when a header is found but no transactions follow", () => {
    expect(() => parseStatement(hdfcHeader)).toThrow(/No transactions/);
  });
});

describe("parseStatement: messy files", () => {
  it("skips preamble, footer, blank lines; handles BOM + CRLF", () => {
    const csv =
      "﻿" +
      [
        "HDFC BANK Ltd.,,,,,,",
        "Account No: XXXX4321,,,,,,",
        ",,,,,,",
        "",
        hdfcHeader,
        "05/11/26,Chai,1,05/11/26,40.00,,960.00",
        "",
        ",,,,,,",
        "06/11/26,Salary,2,06/11/26,,100.00,1060.00",
        "*** End of statement ***,,,,,,",
      ].join("\r\n");
    const r = parseStatement(csv);
    expect(r.txns.map((t) => t.amount)).toEqual([-40, 100]);
    expect(r.skipped).toBe(0);
  });

  it("counts rows with a date but no amount as skipped and warns", () => {
    const csv = [hdfcHeader, "05/11/26,Chai,1,05/11/26,40.00,,960", "06/11/26,Weird,2,06/11/26,,,960"].join("\n");
    const r = parseStatement(csv);
    expect(r.txns).toHaveLength(1);
    expect(r.skipped).toBe(1);
    expect(r.warnings[0]).toMatch(/1 row\(s\) skipped/);
  });

  it("skips zero-amount rows", () => {
    const csv = [hdfcHeader, "05/11/26,Chai,1,05/11/26,0.00,0.00,960", "05/11/26,Tea,1,05/11/26,10,,950"].join("\n");
    const r = parseStatement(csv);
    expect(r.txns).toHaveLength(1);
    expect(r.skipped).toBe(1);
  });

  it("collapses whitespace in narrations", () => {
    const csv = [hdfcHeader, "05/11/26,  UPI-A    B  ,1,05/11/26,10,,0"].join("\n");
    expect(parseStatement(csv).txns[0].narration).toBe("UPI-A B");
  });

  it("sorts transactions by date ascending", () => {
    const csv = [hdfcHeader, "09/11/26,B,1,09/11/26,10,,0", "02/11/26,A,1,02/11/26,10,,0"].join("\n");
    expect(parseStatement(csv).txns.map((t) => t.date)).toEqual(["2026-11-02", "2026-11-09"]);
  });

  it("when both debit and credit are filled, debit wins", () => {
    const csv = [hdfcHeader, "05/11/26,X,1,05/11/26,10,20,0"].join("\n");
    expect(parseStatement(csv).txns[0].amount).toBe(-10);
  });

  it("handles 5,000 rows quickly", () => {
    const rows = Array.from({ length: 5000 }, (_, i) => `05/11/26,Txn ${i},${i},05/11/26,${i + 1}.00,,0`);
    const t0 = Date.now();
    const r = parseStatement([hdfcHeader, ...rows].join("\n"));
    expect(r.txns).toHaveLength(5000);
    expect(Date.now() - t0).toBeLessThan(2000);
  });

  it("treats formula-like and unicode narrations as plain data", () => {
    const csv = [hdfcHeader, '05/11/26,"=HYPERLINK(""x"") 😀 चाय",1,05/11/26,10,,0'].join("\n");
    expect(parseStatement(csv).txns[0].narration).toBe('=HYPERLINK("x") 😀 चाय');
  });
});

describe("parseStatement: dedupe ids", () => {
  const csv = [
    hdfcHeader,
    "05/11/26,UPI-CHAI,1,05/11/26,20.00,,980",
    "05/11/26,UPI-CHAI,1,05/11/26,20.00,,960",
    "05/11/26,UPI-CHAI,1,05/11/26,20.00,,940",
    "05/11/26,UPI-CHAI,1,05/11/26,30.00,,910",
    "06/11/26,UPI-CHAI,1,06/11/26,20.00,,890",
  ].join("\n");

  it("gives identical same-day lines distinct ids", () => {
    const ids = parseStatement(csv).txns.map((t) => t.id);
    expect(new Set(ids).size).toBe(5);
  });
  it("is deterministic across parses", () => {
    expect(parseStatement(csv).txns.map((t) => t.id)).toEqual(parseStatement(csv).txns.map((t) => t.id));
  });
  it("overlapping statements share ids for shared lines", () => {
    const a = parseStatement(csv).txns;
    const b = parseStatement([hdfcHeader, ...csv.split("\n").slice(1, 3)].join("\n")).txns;
    expect(b.map((t) => t.id)).toEqual(a.slice(0, 2).map((t) => t.id));
  });
  it("different amount or date changes the id", () => {
    const ids = parseStatement(csv).txns.map((t) => t.id);
    expect(ids[3]).not.toBe(ids[0]);
    expect(ids[4]).not.toBe(ids[0]);
  });
});
