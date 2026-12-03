import type { Decoded, Rail } from "../types";

const BANK_CODES: Record<string, string> = {
  SBIN: "SBI", HDFC: "HDFC Bank", ICIC: "ICICI Bank", UTIB: "Axis Bank", KKBK: "Kotak",
  YESB: "Yes Bank", PYTM: "Paytm Payments Bank", IDIB: "Indian Bank", BARB: "Bank of Baroda",
  PUNB: "PNB", CNRB: "Canara Bank", UBIN: "Union Bank", IDFB: "IDFC First", INDB: "IndusInd",
  FDRL: "Federal Bank", AIRP: "Airtel Payments Bank", AUBL: "AU Small Finance", RATN: "RBL Bank",
  BKID: "Bank of India", MAHB: "Bank of Maharashtra", IOBA: "Indian Overseas Bank", CBIN: "Central Bank",
  UCBA: "UCO Bank", KARB: "Karnataka Bank", SIBL: "South Indian Bank", JAKA: "J&K Bank",
};

const BANK_WORDS = /\b(bank|banking)\b$|^(sbi|hdfc|icici|axis|kotak|yes|paytm|pnb|idfc)( bank)?$/i;

/** UPI notes that carry no information. */
const GENERIC_NOTES = new Set([
  "payment", "pay", "paid", "upi", "na", "n a", "nil", "none", "null", "transfer", "sent", "pay to",
  "payment from ph", "payment from phonepe", "sent using paytm upi", "paid via cred", "upi payment",
  "collect", "upiintent", "upi intent", "ok", "dr", "cr", "p2m", "p2a", "to", "by", "from", "neft",
  "imps", "paytm", "phonepe", "gpay", "google pay", "bhim", "mb", "ib", "mobile banking",
  "no remarks", "remarks", "others", "other", "pay to merchant", "merchant payment", "money sent",
  "payment for", "upi collect", "qr", "scan and pay",
]);

const IFSC = /^[A-Z]{4}0[A-Z0-9]{6}$/;
const REF = /^\d{9,}$/;
const PHONE = /^(\+?91)?[6-9]\d{9}$/;

export const isVpa = (s: string) => /^[\w.\-]{2,256}@[a-z][a-z0-9.\-]{1,64}$/i.test(s.trim());

function bankFromToken(t: string): string | undefined {
  const u = t.toUpperCase().trim();
  if (BANK_CODES[u]) return BANK_CODES[u];
  if (IFSC.test(u)) return BANK_CODES[u.slice(0, 4)] ?? u.slice(0, 4);
  if (BANK_WORDS.test(t.trim())) return t.trim();
  return undefined;
}

function cleanName(s: string): string {
  return s
    .replace(/[_*]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function isGenericNote(s: string): boolean {
  const n = s.toLowerCase().replace(/[^a-z ]/g, " ").replace(/\s+/g, " ").trim();
  return !n || GENERIC_NOTES.has(n) || n.length < 2;
}

/** Splits a UPI narration body into typed parts. Works across HDFC/SBI/ICICI/Axis/Kotak layouts. */
function decodeUpi(body: string): Decoded {
  const tokens = body
    .split(/[/|]| - |-(?=[A-Za-z0-9])|(?<=[A-Za-z0-9])-/)
    .map((t) => t.trim())
    .filter(Boolean);

  const d: Decoded = { rail: "UPI" };
  const texts: string[] = [];
  for (const raw of tokens) {
    const t = raw.trim();
    const u = t.toUpperCase();
    if (u === "UPI" || u === "DR" || u === "CR" || u === "UPIAR" || u === "UPIAB" || u === "REV") continue;
    if (u === "P2M" || u === "P2A") {
      d.upiType = u;
      continue;
    }
    if (!d.vpa && isVpa(t)) {
      d.vpa = t.toLowerCase();
      continue;
    }
    if (!d.ref && REF.test(t)) {
      d.ref = t;
      continue;
    }
    const bank = bankFromToken(t);
    if (bank && !d.bank) {
      d.bank = bank;
      continue;
    }
    if (/^\d+$/.test(t)) continue;
    texts.push(t);
  }
  // First meaningful text = payee name, the rest = note (if not generic).
  const meaningful = texts.filter((t) => !isGenericNote(t));
  if (meaningful.length) {
    // ICICI puts the note before the VPA ("UPI/ref/note/vpa/bank"); prefer a token that looks like a name.
    const nameIdx = meaningful.findIndex((t) => /[a-z]{2,}/i.test(t) && !PHONE.test(t.replace(/\D/g, "")));
    if (nameIdx >= 0) {
      d.payeeName = cleanName(meaningful[nameIdx]);
      const rest = meaningful.filter((_, i) => i !== nameIdx);
      if (rest.length) d.note = cleanName(rest.join(" "));
    }
  }
  return d;
}

function namedParts(body: string): string | undefined {
  const parts = body
    .split(/[/\-|:]/)
    .map((p) => p.trim())
    .filter((p) => p && /[a-z]{3,}/i.test(p) && !IFSC.test(p.toUpperCase()) && !REF.test(p) && !isGenericNote(p));
  const filtered = parts.filter((p) => !bankFromToken(p) && !/^(neft|imps|rtgs|mmt|ach|nach|ecs|cr|dr|inb|ib|mb)$/i.test(p));
  return filtered[0] ? cleanName(filtered[0]) : undefined;
}

export function decodeNarration(narration: string): Decoded {
  // SBI prefixes every line with "TO TRANSFER-" / "BY TRANSFER-" / "BY CLEARING-"
  const n = narration.trim().replace(/^(TO|BY)\s+(TRANSFER|CLEARING|CASH)\s*[-/]\s*/i, "");
  const u = n.toUpperCase();

  // UPI: anywhere "UPI" appears as a segment (SBI prefixes with "TO TRANSFER-" / "BY TRANSFER-")
  const upiIdx = u.search(/(^|[\s/\-])UPI[\s/\-]/);
  if (upiIdx >= 0 || /@[a-z]/i.test(n)) {
    const body = upiIdx >= 0 ? n.slice(upiIdx).replace(/^[\s/\-]*UPI[\s/\-]*/i, "") : n;
    return decodeUpi(body);
  }

  let rail: Rail = "OTHER";
  if (/\b(ATW|NWD|EAW|ATM|CASH WDL|CASH WITHDRAWAL|CWDR)\b/.test(u)) rail = "ATM";
  else if (/\bSAL(ARY)?\b/.test(u) && !/\bSALE\b/.test(u)) rail = "SALARY";
  else if (/\b(INT\.?PD|INT\.? ?CR|INTEREST|INT PAID|SB INT|CREDIT INTEREST)\b/.test(u)) rail = "INTEREST";
  else if (/\b(CHRG|CHGS?|CHARGES?|GST|ANNUAL FEE|AMC CHG|AMC FEE|SMS ALERT|MIN BAL|NON MAINT|DEBIT CARD FEE|PENALTY|CONSOLIDATED CHARGES)\b/.test(u)) rail = "CHARGES";
  else if (/\b(NACH|ACH|ECS|SI-|SI\/|STANDING INSTRUCTION|AUTOPAY|E-MANDATE|EMANDATE)\b/.test(u)) rail = "NACH";
  else if (/\bNEFT\b/.test(u)) rail = "NEFT";
  else if (/\bRTGS\b/.test(u)) rail = "RTGS";
  else if (/\b(IMPS|MMT)\b/.test(u)) rail = "IMPS";
  else if (/\b(POS|PCD|VPS|VIN|ECOM|DEBIT CARD|ME DC|CARD \d|VISA|RUPAY|MASTERCARD)\b/.test(u)) rail = "CARD";
  else if (/\b(BIL|BILLPAY|BBPS|BPAY)\b/.test(u)) rail = "BILLPAY";
  else if (/\b(CHQ|CHEQUE|CLG|CLEARING)\b/.test(u)) rail = "CHEQUE";

  const d: Decoded = { rail };
  const refMatch = n.match(/\b\d{9,}\b/);
  if (refMatch) d.ref = refMatch[0];

  let body = n;
  if (rail === "CARD") body = n.replace(/\b(POS|PCD|VPS|VIN|ECOM|ME DC|DEBIT CARD|VISA|RUPAY|MASTERCARD)\b/gi, " ").replace(/\b[X\d*]{4,}\b/gi, " ");
  if (rail === "NACH") body = n.replace(/\b(NACH|ACH|ECS|D|DR|CR|SI|AUTOPAY|E-MANDATE|EMANDATE|DEBIT)\b/gi, " ");
  if (rail === "NEFT" || rail === "IMPS" || rail === "RTGS" || rail === "SALARY") body = n.replace(/\b(NEFT|IMPS|RTGS|MMT|CR|DR|INB|IB|MB|P2A)\b/gi, " ");
  if (rail === "BILLPAY") body = n.replace(/\b(BIL|BILLPAY|BBPS|BPAY|ONL|INB)\b/gi, " ");

  if (rail !== "ATM" && rail !== "INTEREST" && rail !== "CHARGES") {
    const name = namedParts(body);
    if (name) d.payeeName = name;
  }
  return d;
}

export function vpaLocal(vpa?: string): string {
  return vpa ? vpa.split("@")[0] : "";
}

export function isPhoneVpa(vpa?: string): boolean {
  return !!vpa && PHONE.test(vpaLocal(vpa).replace(/[^\d+]/g, ""));
}
