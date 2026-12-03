import type { ParseResult, RawTxn } from "./types";

/** Hard cap per cell; anything longer is truncated (no real bank cell is near this). */
export const MAX_CELL = 2000;
/** Narrations are truncated to this length before storage/enrichment. */
export const MAX_NARRATION = 500;

/** RFC-4180-ish CSV splitter (quotes, escaped quotes, CRLF). */
export function splitCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = "";
  let inQuotes = false;
  const src = text.replace(/^﻿/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (inQuotes) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else inQuotes = false;
      } else cell += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\n" || c === "\r") {
      if (cell.length > MAX_CELL) cell = cell.slice(0, MAX_CELL);
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else cell += c;
  }
  if (cell !== "" || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((c) => (c.length > MAX_CELL ? c.slice(0, MAX_CELL) : c).trim()));
}

const MONTHS: Record<string, number> = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12,
};

function pad(n: number) {
  return String(n).padStart(2, "0");
}

function validDate(y: number, m: number, d: number): string | null {
  if (y < 100) y += 2000;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(Date.UTC(y, m - 1, d));
  if (dt.getUTCMonth() !== m - 1) return null;
  return `${y}-${pad(m)}-${pad(d)}`;
}

/** Parses Indian bank date formats into ISO yyyy-mm-dd. Day-first is assumed. */
export function parseDate(raw: string): string | null {
  const s = raw.trim().replace(/\s+/g, " ");
  if (!s) return null;
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return validDate(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{2,4})\b/);
  if (m) return validDate(+m[3], +m[2], +m[1]);
  m = s.match(/^(\d{1,2})[\s\-/]([A-Za-z]{3,4})[A-Za-z]*[\s\-/,]+(\d{2,4})\b/);
  if (m) {
    const mon = MONTHS[m[2].slice(0, 3).toLowerCase()];
    if (mon) return validDate(+m[3], mon, +m[1]);
  }
  return null;
}

/** Parses "1,23,456.78", "₹ 250", "(500.00)", "250.00 Dr", "-120". Returns null if blank. */
export function parseAmount(raw: string): number | null {
  if (raw == null) return null;
  let s = String(raw).trim();
  if (!s || s === "-" || s === "--") return null;
  let sign = 1;
  if (/dr\.?$/i.test(s)) {
    sign = -1;
    s = s.replace(/\s*dr\.?$/i, "");
  } else if (/cr\.?$/i.test(s)) s = s.replace(/\s*cr\.?$/i, "");
  else if (/\d-$/.test(s)) {
    sign = -1;
    s = s.slice(0, -1);
  }
  if (/^\(.*\)$/.test(s)) {
    sign = -sign;
    s = s.slice(1, -1);
  }
  s = s.replace(/[₹,\s]|INR|Rs\.?/gi, "");
  if (s.startsWith("-")) {
    sign = -sign;
    s = s.slice(1);
  }
  if (!/^\d+(\.\d+)?$|^\.\d+$/.test(s)) return null;
  const n = Number(s);
  if (!Number.isFinite(n)) return null;
  return sign * n;
}

const norm = (h: string) => h.toLowerCase().replace(/[^a-z]/g, "");

interface Layout {
  bank: string;
  headerRow: number;
  date: number;
  narration: number;
  debit?: number;
  credit?: number;
  amount?: number;
  drcr?: number;
  balance?: number;
  ref?: number;
}

function findCol(headers: string[], tests: ((h: string) => boolean)[]): number | undefined {
  for (const t of tests) {
    const i = headers.findIndex(t);
    if (i >= 0) return i;
  }
  return undefined;
}

export function detectLayout(rows: string[][]): Layout | null {
  const limit = Math.min(rows.length, 40);
  for (let r = 0; r < limit; r++) {
    const h = rows[r].map(norm);
    const date = findCol(h, [
      (x) => x === "txndate" || x === "transactiondate" || x === "trandate",
      (x) => x === "date",
      (x) => x.includes("date") && !x.includes("value"),
      (x) => x === "valuedate" || x === "valuedt",
    ]);
    const narration = findCol(h, [
      (x) => x === "narration",
      (x) => x === "transactionremarks" || x === "remarks",
      (x) => x === "description" || x === "transactiondescription",
      (x) => x === "particulars" || x === "details" || x === "transactiondetails",
    ]);
    if (date === undefined || narration === undefined) continue;

    const debit = findCol(h, [
      (x) => x.startsWith("withdrawal"),
      (x) => x === "debit" || x === "debitamount" || x === "dr" || x === "debitinr" || x === "debitamountinr",
    ]);
    const credit = findCol(h, [
      (x) => x.startsWith("deposit"),
      (x) => x === "credit" || x === "creditamount" || x === "cr" || x === "creditinr" || x === "creditamountinr",
    ]);
    const amount = findCol(h, [(x) => x === "amount" || x === "amountinr" || x === "transactionamount"]);
    const drcr = findCol(h, [(x) => x === "drcr" || x === "type" || x === "crdr" || x === "debitcredit"]);
    const balance = findCol(h, [(x) => x.includes("balance") || x === "bal"]);
    const ref = findCol(h, [(x) => x.includes("ref") || x.includes("chq") || x.includes("cheque")]);

    if ((debit === undefined || credit === undefined) && amount === undefined) continue;

    const sig = h.join("|");
    const bank = sig.includes("narration") && sig.includes("closingbalance")
      ? "HDFC Bank"
      : sig.includes("transactionremarks")
        ? "ICICI Bank"
        : sig.includes("particulars") && sig.includes("sol")
          ? "Axis Bank"
          : sig.includes("txndate") && sig.includes("description")
            ? "State Bank of India"
            : drcr !== undefined
              ? "Kotak / Generic (Dr-Cr)"
              : "Generic";

    return { bank, headerRow: r, date, narration, debit, credit, amount, drcr, balance, ref };
  }
  return null;
}

/** Stable, content-based id so re-uploading the same statement doesn't duplicate rows. */
export function txnId(date: string, narration: string, amount: number, seq: number): string {
  const s = `${date}|${narration}|${amount}|${seq}`;
  let h = 5381;
  for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0;
  return `t${(h >>> 0).toString(36)}`;
}

export function parseStatement(text: string): ParseResult {
  const rows = splitCsv(text).filter((r) => r.some((c) => c !== ""));
  const layout = detectLayout(rows);
  if (!layout) {
    throw new Error(
      "Couldn't recognise this statement. Expected a CSV with a Date column, a Narration/Description/Particulars column and Debit/Credit (or Amount) columns.",
    );
  }
  const txns: RawTxn[] = [];
  const warnings: string[] = [];
  const seen = new Map<string, number>();
  let skipped = 0;

  for (let r = layout.headerRow + 1; r < rows.length; r++) {
    const row = rows[r];
    const date = parseDate(row[layout.date] ?? "");
    const narration = (row[layout.narration] ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_NARRATION);
    if (!date || !narration) {
      // Footer lines, separators ("*****"), opening balance rows etc.
      if (row.filter(Boolean).length > 1) skipped++;
      continue;
    }
    let amount: number | null = null;
    if (layout.debit !== undefined && layout.credit !== undefined) {
      const d = parseAmount(row[layout.debit] ?? "");
      const c = parseAmount(row[layout.credit] ?? "");
      if (d && Math.abs(d) > 0) amount = -Math.abs(d);
      else if (c && Math.abs(c) > 0) amount = Math.abs(c);
    } else if (layout.amount !== undefined) {
      const a = parseAmount(row[layout.amount] ?? "");
      if (a !== null) {
        const t = layout.drcr !== undefined ? (row[layout.drcr] ?? "").toLowerCase() : "";
        if (/^(dr?|debit|withdrawal)\.?$/.test(t)) amount = -Math.abs(a);
        else if (/^(cr?|credit|deposit)\.?$/.test(t)) amount = Math.abs(a);
        else amount = a;
      }
    }
    if (amount === null || amount === 0) {
      skipped++;
      continue;
    }
    const balance = layout.balance !== undefined ? parseAmount(row[layout.balance] ?? "") ?? undefined : undefined;
    const ref = layout.ref !== undefined ? row[layout.ref] || undefined : undefined;
    const key = `${date}|${narration}|${amount}`;
    const seq = seen.get(key) ?? 0;
    seen.set(key, seq + 1);
    txns.push({ id: txnId(date, narration, amount, seq), seq, date, narration, amount, balance, ref });
  }

  if (!txns.length) throw new Error("No transactions found in this file.");
  if (skipped) warnings.push(`${skipped} row(s) skipped (no valid date or amount).`);
  txns.sort((a, b) => a.date.localeCompare(b.date));
  return { bank: layout.bank, txns, skipped, warnings };
}
