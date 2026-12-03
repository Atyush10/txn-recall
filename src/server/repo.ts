import "server-only";
import { prisma } from "./db";
import { decryptSafe, type Column } from "./crypto";
import { enrichAll, type AiGuess } from "@/lib/engine/enrich";
import type { Category, Enriched, Override, QuickNote, RawTxn, Rule } from "@/lib/types";
import { CATEGORIES } from "@/lib/types";

export const isCategory = (c: unknown): c is Category => typeof c === "string" && (CATEGORIES as readonly string[]).includes(c);
export const toRupees = (p: number | bigint) => Number(p) / 100;
export const toPaise = (r: number) => BigInt(Math.round(r * 100));

const dec = (userId: string, column: Column) => (v: string) => decryptSafe(v, { userId, column });

export async function loadRules(userId: string): Promise<(Rule & { payeeKey: string })[]> {
  const rows = await prisma.rule.findMany({ where: { userId }, orderBy: { createdAt: "desc" } });
  return rows.map((r) => ({
    id: r.id,
    payeeKey: dec(userId, "Rule.payeeKey")(r.payeeKeyEnc),
    payeeLabel: dec(userId, "Rule.payeeLabel")(r.payeeLabelEnc),
    description: dec(userId, "Rule.description")(r.descriptionEnc),
    category: isCategory(r.category) ? r.category : "Uncategorised",
    createdAt: r.createdAt.toISOString(),
  }));
}

export async function loadNotes(userId: string): Promise<QuickNote[]> {
  const rows = await prisma.quickNote.findMany({ where: { userId }, orderBy: { date: "desc" } });
  return rows.map((n) => ({
    id: n.id,
    date: n.date,
    amount: toRupees(n.amountPaise),
    note: dec(userId, "QuickNote.note")(n.noteEnc),
    category: isCategory(n.category) ? n.category : undefined,
    createdAt: n.createdAt.toISOString(),
  }));
}

/** Loads and enriches every transaction for one user. All queries are scoped by userId. */
export async function loadEnriched(userId: string): Promise<{ txns: Enriched[]; rules: Rule[]; notes: QuickNote[] }> {
  const [rows, rules, notes] = await Promise.all([
    prisma.transaction.findMany({ where: { userId }, orderBy: [{ date: "asc" }, { createdAt: "asc" }] }),
    loadRules(userId),
    loadNotes(userId),
  ]);
  const overrides = new Map<string, Override>();
  const ai = new Map<string, AiGuess>();
  const raws: RawTxn[] = rows.map((r) => {
    if (r.overrideDescEnc && isCategory(r.overrideCategory)) overrides.set(r.id, { description: dec(userId, "Transaction.overrideDesc")(r.overrideDescEnc), category: r.overrideCategory });
    if (r.aiDescEnc && isCategory(r.aiCategory)) ai.set(r.id, { description: dec(userId, "Transaction.aiDesc")(r.aiDescEnc), category: r.aiCategory });
    return { id: r.id, date: r.date, narration: dec(userId, "Transaction.narration")(r.narrationEnc), amount: toRupees(r.amountPaise), balance: r.balancePaise == null ? undefined : toRupees(r.balancePaise) };
  });
  const txns = enrichAll(raws, { rules, notes, overrides, ai });
  return { txns, rules, notes };
}

