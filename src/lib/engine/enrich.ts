import type { Category, Confidence, Decoded, Enriched, Override, QuickNote, RawTxn, Rule, Source } from "../types";
import { decodeNarration, isPhoneVpa, vpaLocal } from "./decode";
import { BUSINESS_HINTS, NOTE_HINTS, QR_VPA_PATTERNS, findMerchant } from "./merchants";

export interface AiGuess {
  description: string;
  category: Category;
}

export interface EnrichContext {
  rules?: Rule[];
  notes?: QuickNote[];
  overrides?: Map<string, Override>;
  ai?: Map<string, AiGuess>;
}

interface Base {
  description: string;
  category: Category;
  confidence: Confidence;
  reason: string;
  source: Source;
  suggestions: Category[];
}

const BUSINESS_WORDS = /\b(ltd|limited|pvt|private|llp|inc|corp|corporation|company|co|enterprises?|industries|technologies|tech|solutions|services|systems|ventures|retail|foods|global|india|international|trust|agency|agencies|associates|group|hospitality|labs?)\b/i;

export const titleCase = (s: string) =>
  s.toLowerCase().replace(/\b([a-z])/g, (c) => c.toUpperCase()).replace(/\s+/g, " ").trim();

export const formatINR = (n: number) =>
  `₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: Math.abs(n) % 1 ? 2 : 0 })}`;

export function looksLikePerson(name?: string): boolean {
  if (!name) return false;
  const n = name.trim();
  if (n.length < 3 || n.length > 40) return false;
  if (!/^[a-z .']+$/i.test(n)) return false;
  if (BUSINESS_WORDS.test(n)) return false;
  if (BUSINESS_HINTS.some((h) => h.re.test(n))) return false;
  const words = n.split(/\s+/).filter(Boolean);
  return words.length >= 1 && words.length <= 4;
}

function qrProvider(vpa?: string): string | null {
  if (!vpa) return null;
  for (const p of QR_VPA_PATTERNS) if (p.re.test(vpa)) return p.provider;
  return null;
}

function amountSuggestions(amount: number, first?: Category): Category[] {
  const a = Math.abs(amount);
  const base: Category[] =
    a <= 200
      ? ["Food & Dining", "Groceries", "Transport", "Personal Care"]
      : a <= 2000
        ? ["Groceries", "Food & Dining", "Shopping", "Health"]
        : ["Shopping", "Rent", "Transfers", "Bills & Utilities"];
  return first ? [first, ...base.filter((c) => c !== first)].slice(0, 4) : base;
}

const isRefund = (n: string) => /\b(refund|reversal|rev|reversed|cashback|chargeback|rfnd)\b/i.test(n);

/** Rule key. Direction is part of the key so a rule for paying someone never relabels money they send you. */
export function payeeKeyOf(raw: RawTxn, d: Decoded): { key: string; label: string } {
  const k = basePayeeKey(raw, d);
  return { key: `${raw.amount < 0 ? "out" : "in"}|${k.key}`, label: k.label };
}

/** Rules need a specific payee; generic keys (e.g. digits-only narrations) would match unrelated lines. */
export const ruleableKey = (key: string) => !/\|nar:.{0,5}$/.test(key);

function basePayeeKey(raw: RawTxn, d: Decoded): { key: string; label: string } {
  if (d.vpa) return { key: `vpa:${d.vpa}`, label: d.payeeName ? `${titleCase(d.payeeName)} (${d.vpa})` : d.vpa };
  if (d.payeeName) return { key: `name:${d.payeeName.toLowerCase()}`, label: titleCase(d.payeeName) };
  const cleaned = raw.narration.toLowerCase().replace(/\d+/g, "").replace(/[^a-z]+/g, " ").trim().slice(0, 40);
  return { key: `nar:${cleaned}`, label: titleCase(cleaned) || raw.narration.slice(0, 30) };
}

/** Deterministic classification from the statement line alone (no user data). */
export function classify(raw: RawTxn, d: Decoded): Base {
  const debit = raw.amount < 0;
  const name = d.payeeName ? titleCase(d.payeeName) : undefined;

  // 1. Rails that are unambiguous on their own
  if (d.rail === "ATM" && !debit) return { description: "Cash deposit", category: "Income", confidence: "medium", reason: "ATM / cash deposit", source: "rail", suggestions: ["Income", "Transfers"] };
  if (d.rail === "ATM") return { description: "ATM cash withdrawal", category: "Cash", confidence: "high", reason: "ATM withdrawal code in narration", source: "rail", suggestions: [] };
  if (d.rail === "INTEREST" && !debit) return { description: "Interest credited", category: "Income", confidence: "high", reason: "Interest credit code in narration", source: "rail", suggestions: [] };
  if (d.rail === "CHARGES" && debit) return { description: "Bank charges / fees", category: "Fees & Charges", confidence: "high", reason: "Charge/fee code in narration", source: "rail", suggestions: [] };
  if (d.rail === "SALARY" && !debit) return { description: name ? `Salary: ${name}` : "Salary credited", category: "Income", confidence: "high", reason: "“SAL/SALARY” in narration", source: "rail", suggestions: [] };

  // 2. Known merchant
  const hit = findMerchant({ vpa: d.vpa, payeeName: d.payeeName, narration: raw.narration });
  if (hit) {
    const mer = hit.merchant;
    const why = hit.via === "vpa" ? `Matched ${mer.name} from UPI ID ${hit.matched}` : hit.via === "name" ? `Matched ${mer.name} from payee name` : `Matched “${hit.matched}” in narration`;
    if (!debit) {
      const refund = isRefund(raw.narration) || mer.category !== "Investments";
      return {
        description: refund && mer.category !== "Investments" ? `Refund or credit: ${mer.name}` : `${mer.name} (credit)`,
        category: mer.category === "Investments" ? "Investments" : "Income",
        confidence: hit.via === "narration" ? "medium" : "high",
        reason: why,
        source: "merchant",
        suggestions: [],
      };
    }
    // "Amazon (order)", "BESCOM (electricity bill)": the UPI note, minus a repeat of the merchant's name
    const note = d.note && !/payment/i.test(d.note)
      ? d.note.replace(new RegExp(`^(?:\\s*${mer.name.replace(/[^a-z0-9]+/gi, "\\W*")}\\W*)+`, "i"), "").trim().toLowerCase()
      : "";
    const desc = note ? `${mer.name} (${note})` : mer.name;
    const strong = hit.via !== "narration" || hit.matched.includes(" ") || hit.matched.length >= 8;
    return { description: desc, category: mer.category, confidence: strong ? "high" : "medium", reason: why, source: "merchant", suggestions: [] };
  }

  // 3. Refund / reversal credits
  if (!debit && isRefund(raw.narration)) return { description: name ? `Refund: ${name}` : "Refund / reversal", category: "Income", confidence: "medium", reason: "Refund/reversal keyword in narration", source: "rail", suggestions: [] };

  // 4. Local business keywords in the payee name ("SHREE GANESH STORES", "ANNAPURNA HOTEL")
  const hint = name ? BUSINESS_HINTS.find((h) => h.re.test(name)) : undefined;
  const qr = qrProvider(d.vpa);
  if (hint && debit) {
    return {
      description: name!,
      category: hint.category,
      confidence: "medium",
      reason: `Payee name looks like a ${hint.label}${qr ? ` (paid via ${qr})` : ""}`,
      source: "pattern",
      suggestions: amountSuggestions(raw.amount, hint.category),
    };
  }

  // 5. Merchant QR / aggregator VPA with no recognisable name → local shop
  if (qr && debit) {
    const small = Math.abs(raw.amount) <= 200;
    return {
      description: name && !looksLikePerson(name) ? `${name} (shop)` : name ? `${name} (local shop)` : `Local shop (${qr})`,
      category: "Uncategorised",
      confidence: "low",
      reason: `Merchant QR payment via ${qr}${small ? "; small amount, likely tea or snacks, an auto ride or a local purchase" : ""}`,
      source: "pattern",
      suggestions: amountSuggestions(raw.amount),
    };
  }

  // 6. Person-to-person
  const personalVpa = !!d.vpa && !qr && (isPhoneVpa(d.vpa) || /^[a-z][a-z.\-_]*\d{0,4}$/i.test(vpaLocal(d.vpa)));
  const p2p = d.upiType === "P2A" || (personalVpa && (!name || looksLikePerson(name))) ||
    ((d.rail === "NEFT" || d.rail === "IMPS" || d.rail === "RTGS") && looksLikePerson(name));
  if (p2p) {
    const who = name ?? (d.vpa && !isPhoneVpa(d.vpa) ? d.vpa : "a contact");
    const noteHint = d.note ? NOTE_HINTS.find((h) => h.re.test(d.note!)) : undefined;
    if (noteHint && debit)
      return { description: `${titleCase(d.note!)}: paid to ${who}`, category: noteHint.category, confidence: "medium", reason: `Person-to-person payment; your UPI note “${d.note}” suggests ${noteHint.category}`, source: "p2p", suggestions: [noteHint.category, "Transfers"] };
    return debit
      ? { description: `Paid to ${who}`, category: "Transfers", confidence: "medium", reason: `Person-to-person ${d.rail} transfer${d.note ? `; note “${d.note}”` : ""}`, source: "p2p", suggestions: ["Transfers", "Rent", "Food & Dining", "Personal Care"] }
      : { description: `Received from ${who}`, category: "Transfers", confidence: "medium", reason: `Incoming person-to-person ${d.rail} transfer`, source: "p2p", suggestions: ["Transfers", "Income"] };
  }

  // 7. Company credits (NEFT/RTGS from a business) → income
  if (!debit && name && BUSINESS_WORDS.test(name)) return { description: `Credit from ${name}`, category: "Income", confidence: "medium", reason: "Credit from a registered business", source: "rail", suggestions: ["Income", "Transfers"] };

  // 8. Auto-debits (NACH/ACH/SI)
  if (d.rail === "NACH" && debit) return { description: name ? `Auto-debit: ${name}` : "Auto-debit (mandate)", category: "EMI & Loans", confidence: "medium", reason: "NACH/ACH mandate — usually an EMI, SIP or insurance premium", source: "rail", suggestions: ["EMI & Loans", "Investments", "Insurance", "Bills & Utilities"] };
  if (d.rail === "BILLPAY" && debit) return { description: name ? `Bill payment: ${name}` : "Bill payment", category: "Bills & Utilities", confidence: "medium", reason: "Bill-pay (BBPS) code in narration", source: "rail", suggestions: [] };

  // 9. Fallback
  const desc = (name ?? (d.vpa ? d.vpa : titleCase(raw.narration.replace(/\d{6,}/g, "").replace(/[/\-_]+/g, " ")).slice(0, 48))) || "Unknown transaction";
  return {
    description: desc,
    category: debit ? "Uncategorised" : "Income",
    confidence: "low",
    reason: debit ? `Couldn't identify this ${d.rail === "OTHER" ? "payment" : d.rail + " payment"}` : "Unrecognised credit",
    source: "none",
    suggestions: debit ? amountSuggestions(raw.amount) : ["Income", "Transfers"],
  };
}

const dayDiff = (a: string, b: string) => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;

export type NoteMatch = QuickNote & { /** 2+ debit lines fit this note; the closest is only a suggestion */ ambiguous: boolean };

const paiseOf = (n: number) => Math.round(Math.abs(n) * 100);

/**
 * Quick Capture notes to debit lines: exact amount (to the paisa), within ±2 days, each note to at most one line
 * and each line to at most one note. With one candidate the match is sure; with more, the closest date is
 * suggested and flagged ambiguous (counted over every fitting line, so a second note can't make it look sure).
 */
export function matchNotes(txns: RawTxn[], notes: QuickNote[]): Map<string, NoteMatch> {
  const out = new Map<string, NoteMatch>();
  const used = new Set<string>();
  const debits = txns.filter((t) => t.amount < 0).sort((a, b) => a.date.localeCompare(b.date));
  for (const note of [...notes].sort((a, b) => a.date.localeCompare(b.date))) {
    const fits = debits.filter((t) => paiseOf(t.amount) === paiseOf(note.amount) && dayDiff(t.date, note.date) <= 2);
    let best: RawTxn | null = null;
    for (const t of fits) if (!used.has(t.id) && (!best || dayDiff(t.date, note.date) < dayDiff(best.date, note.date))) best = t;
    if (best) {
      used.add(best.id);
      out.set(best.id, { ...note, ambiguous: fits.length > 1 });
    }
  }
  return out;
}

export function enrichAll(raws: RawTxn[], ctx: EnrichContext = {}): Enriched[] {
  const rules = new Map((ctx.rules ?? []).map((r) => [r.payeeKey, r]));
  const notes = matchNotes(raws, ctx.notes ?? []);
  return raws.map((raw) => {
    const decoded = decodeNarration(raw.narration);
    const { key, label } = payeeKeyOf(raw, decoded);
    const base = classify(raw, decoded);
    let r: Base = base;
    let userNote: string | undefined;
    let noteId: string | undefined;

    const ai = ctx.ai?.get(raw.id);
    if (ai && base.confidence === "low") {
      r = { ...base, description: ai.description, category: ai.category, confidence: "medium", reason: `AI suggestion (${base.reason.toLowerCase()})`, source: "ai" };
    }
    const rule = rules.get(key);
    if (rule) r = { description: rule.description, category: rule.category, confidence: "high", reason: `Your rule for ${rule.payeeLabel}`, source: "rule", suggestions: [] };
    const note = notes.get(raw.id);
    if (note) {
      userNote = note.note;
      noteId = note.id;
      r = {
        description: note.note,
        category: note.category ?? (r.category !== "Uncategorised" ? r.category : "Uncategorised"),
        // An ambiguous match is never auto-completed: it waits in Review for the person to confirm
        confidence: !note.ambiguous && (note.category || r.category !== "Uncategorised") ? "high" : "medium",
        reason: note.ambiguous
          ? `Probably your Quick Capture note from ${note.date}; another payment of the same amount is within 2 days, so please confirm`
          : `Matched your Quick Capture note from ${note.date}`,
        source: "note",
        suggestions: r.suggestions,
      };
    }
    const ov = ctx.overrides?.get(raw.id);
    if (ov) r = { description: ov.description, category: ov.category, confidence: "high", reason: "Set by you", source: "user", suggestions: [] };

    return { ...raw, decoded, payeeKey: key, payeeLabel: label, userNote, noteId, ...r };
  });
}

export const needsReview = (t: Enriched) => t.confidence !== "high";

/**
 * The one definition of progress used everywhere: "review" = anything not High (Medium included);
 * "tagged" = High because of you (an edit, your rule, or your Quick Capture note); "auto" = High from the engine alone.
 */
export type Bucket = "auto" | "tagged" | "review";
const BY_YOU: readonly Source[] = ["user", "rule", "note"];
export const bucketOf = (t: Enriched): Bucket => (needsReview(t) ? "review" : BY_YOU.includes(t.source) ? "tagged" : "auto");
