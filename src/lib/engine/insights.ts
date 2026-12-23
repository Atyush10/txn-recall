import { NON_SPEND, type Category, type Enriched } from "../types";
import { bucketOf, needsReview, type Bucket } from "./enrich";

export const monthOf = (iso: string) => iso.slice(0, 7);

export function monthsIn(txns: Enriched[]): string[] {
  return [...new Set(txns.map((t) => monthOf(t.date)))].sort().reverse();
}

export function monthLabel(ym: string): string {
  const [y, m] = ym.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, 1)).toLocaleString("en-IN", { month: "long", year: "numeric", timeZone: "UTC" });
}

export interface Summary {
  moneyIn: number;
  moneyOut: number;
  spend: number;
  net: number;
  count: number;
  /** Auto-done, tagged by you, needs review: count, % of lines and % of money (see bucketOf) */
  progress: Record<Bucket, BucketStat>;
}

export interface BucketStat {
  count: number;
  pct: number;
  valuePct: number;
}

const paise = (r: number) => Math.round(r * 100);

export function summarize(txns: Enriched[]): Summary {
  // Accumulate integer paise to avoid float drift (e.g. 30 × 19.99)
  let moneyIn = 0, moneyOut = 0, spend = 0, total = 0;
  const raw: Record<Bucket, { count: number; value: number }> = { auto: { count: 0, value: 0 }, tagged: { count: 0, value: 0 }, review: { count: 0, value: 0 } };
  for (const t of txns) {
    const p = paise(t.amount);
    if (p > 0) moneyIn += p;
    else {
      moneyOut -= p;
      if (!NON_SPEND.includes(t.category)) spend -= p;
    }
    total += Math.abs(p);
    const b = raw[bucketOf(t)];
    b.count++;
    b.value += Math.abs(p);
  }
  const stat = ({ count, value }: { count: number; value: number }): BucketStat => ({
    count,
    pct: txns.length ? Math.round((count / txns.length) * 100) : 0,
    valuePct: total ? Math.round((value / total) * 100) : 0,
  });
  return {
    moneyIn: moneyIn / 100,
    moneyOut: moneyOut / 100,
    spend: spend / 100,
    net: (moneyIn - moneyOut) / 100,
    count: txns.length,
    progress: { auto: stat(raw.auto), tagged: stat(raw.tagged), review: stat(raw.review) },
  };
}

export function byCategory(txns: Enriched[]): { category: Category; amount: number; count: number }[] {
  const map = new Map<Category, { amount: number; count: number }>();
  for (const t of txns) {
    if (t.amount >= 0 || NON_SPEND.includes(t.category)) continue;
    const e = map.get(t.category) ?? { amount: 0, count: 0 };
    e.amount += -paise(t.amount);
    e.count++;
    map.set(t.category, e);
  }
  return [...map.entries()].map(([category, v]) => ({ category, amount: v.amount / 100, count: v.count })).sort((a, b) => b.amount - a.amount);
}

export function topPayees(txns: Enriched[], n = 8) {
  const map = new Map<string, { label: string; amount: number; count: number; category: Category }>();
  for (const t of txns) {
    if (t.amount >= 0) continue;
    const e = map.get(t.payeeKey) ?? { label: t.description, amount: 0, count: 0, category: t.category };
    e.amount += -t.amount;
    e.count++;
    map.set(t.payeeKey, e);
  }
  return [...map.values()].sort((a, b) => b.amount - a.amount).slice(0, n);
}

export interface Recurring {
  payeeKey: string;
  label: string;
  category: Category;
  typical: number;
  months: number;
  lastDate: string;
}

const median = (xs: number[]) => {
  const s = [...xs].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
};

/** Categories where a monthly repeat is meaningful after just 2 months. */
const SUBSCRIPTION_LIKE: Category[] = ["Entertainment & Subscriptions", "Insurance", "Bills & Utilities", "Rent", "EMI & Loans", "Investments", "Education", "Health"];

/**
 * Same payee, similar amount (±15% of median), and either a subscription-like category in 2+ months
 * or any spend category in 3+ months. Day-to-day spend (food, groceries, transfers) needs 3+ months.
 */
export function recurring(all: Enriched[]): Recurring[] {
  const groups = new Map<string, Enriched[]>();
  for (const t of all) {
    if (t.amount >= 0 || t.category === "Cash" || t.category === "Fees & Charges") continue;
    const g = groups.get(t.payeeKey) ?? [];
    g.push(t);
    groups.set(t.payeeKey, g);
  }
  const out: Recurring[] = [];
  for (const [key, g] of groups) {
    const med = median(g.map((t) => -t.amount));
    const similar = g.filter((t) => Math.abs(-t.amount - med) <= med * 0.15);
    const months = new Set(similar.map((t) => monthOf(t.date)));
    if (months.size < 2) continue; // also guarantees `similar` is non-empty
    const last = similar.reduce((a, b) => (a.date > b.date ? a : b));
    if (months.size < 2 || (months.size < 3 && !SUBSCRIPTION_LIKE.includes(last.category))) continue;
    out.push({ payeeKey: key, label: last.description, category: last.category, typical: Math.round(med), months: months.size, lastDate: last.date });
  }
  return out.sort((a, b) => b.typical - a.typical);
}

export function smallLeakage(txns: Enriched[], threshold = 200) {
  const small = txns.filter((t) => t.amount < 0 && -t.amount <= threshold && !NON_SPEND.includes(t.category));
  return { count: small.length, amount: small.reduce((s, t) => s - t.amount, 0), toReview: small.filter(needsReview).length };
}

export interface Jogger {
  kind: "sameDay" | "history" | "pattern" | "weekday";
  text: string;
}

export interface JoggerIndex {
  byDate: Map<string, Enriched[]>;
  byPayee: Map<string, Enriched[]>;
}

/** Build once per data load; makes memoryJoggers O(items on that day + payments to that payee). */
export function buildJoggerIndex(all: Enriched[]): JoggerIndex {
  const byDate = new Map<string, Enriched[]>();
  const byPayee = new Map<string, Enriched[]>();
  for (const t of all) {
    (byDate.get(t.date) ?? byDate.set(t.date, []).get(t.date)!).push(t);
    (byPayee.get(t.payeeKey) ?? byPayee.set(t.payeeKey, []).get(t.payeeKey)!).push(t);
  }
  return { byDate, byPayee };
}

const WEEKDAY = new Intl.DateTimeFormat("en-IN", { weekday: "long", day: "numeric", month: "short", timeZone: "UTC" });

/** Context clues that help a user remember what a transaction was. */
export function memoryJoggers(t: Enriched, all: Enriched[] | JoggerIndex): Jogger[] {
  const idx = Array.isArray(all) ? buildJoggerIndex(all) : all;
  const out: Jogger[] = [];
  out.push({ kind: "weekday", text: WEEKDAY.format(new Date(`${t.date}T00:00:00Z`)) });

  const sameDay = (idx.byDate.get(t.date) ?? [])
    .filter((o) => o.id !== t.id && o.amount < 0 && o.confidence === "high")
    .sort((a, b) => a.amount - b.amount)
    .slice(0, 3);
  if (sameDay.length)
    out.push({ kind: "sameDay", text: `Same day: ${sameDay.map((o) => `${o.description} ₹${Math.round(-o.amount).toLocaleString("en-IN")}`).join(", ")}` });

  const history = (idx.byPayee.get(t.payeeKey) ?? []).filter((o) => o.amount < 0);
  if (history.length > 1) {
    const avg = history.reduce((s, o) => s - o.amount, 0) / history.length;
    const tagged = history.find((o) => o.id !== t.id && o.source === "user");
    out.push({
      kind: "history",
      text: `You've paid this payee ${history.length} times (avg ₹${Math.round(avg).toLocaleString("en-IN")})${tagged ? `; you once called it “${tagged.description}”` : ""}`,
    });
  }

  const a = -t.amount;
  if (t.amount < 0 && a <= 200) out.push({ kind: "pattern", text: "Small payment: often tea or snacks, an auto-rickshaw, parking or a quick local buy" });
  else if (t.amount < 0 && a % 500 === 0 && a >= 500) out.push({ kind: "pattern", text: "Round amount: often a person-to-person payment, a rent share or a cash-like transfer" });
  return out;
}

export interface ReviewGroup {
  /** The payee key rules use: the UPI ID, else the normalised payee name, else the cleaned narration */
  key: string;
  label: string;
  txns: Enriched[];
  /** Signed sum of the group's lines, and the per-line average */
  total: number;
  average: number;
}

/** Review lines grouped by payee, biggest money first (then most lines), so one decision clears the most. */
export function reviewGroups(queue: Enriched[]): ReviewGroup[] {
  const m = new Map<string, Enriched[]>();
  for (const t of queue) m.set(t.payeeKey, [...(m.get(t.payeeKey) ?? []), t]);
  return [...m.entries()]
    .map(([key, txns]) => {
      const total = txns.reduce((s, t) => s + paise(t.amount), 0) / 100;
      return { key, label: txns[0].payeeLabel, txns: [...txns].sort((a, b) => a.date.localeCompare(b.date)), total, average: Math.round((total / txns.length) * 100) / 100 };
    })
    .sort((a, b) => Math.abs(b.total) - Math.abs(a.total) || b.txns.length - a.txns.length || a.label.localeCompare(b.label));
}
