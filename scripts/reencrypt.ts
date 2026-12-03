/**
 * Re-encrypts every encrypted field with the CURRENT key and AAD binding (format a1).
 * Use it to (a) upgrade legacy unbound ciphertext and (b) rotate keys:
 *   1. add ENCRYPTION_KEY_V2, set ENCRYPTION_KEY_CURRENT=v2 (keep V1 set)
 *   2. npm run reencrypt
 *   3. once it reports 0 remaining, remove ENCRYPTION_KEY_V1
 * Idempotent and resumable: rows already in the current format are skipped.
 */
import { PrismaClient } from "@prisma/client";
import { decrypt, encrypt, isCurrent, type Column } from "../src/server/crypto-core";

const prisma = new PrismaClient();
const BATCH = 500;

function upgrade(value: string | null, userId: string, column: Column): string | null | undefined {
  if (value == null || isCurrent(value)) return undefined; // nothing to do
  return encrypt(decrypt(value, { userId, column }, { allowLegacy: true }), { userId, column });
}

async function run() {
  let changed = 0;
  let failed = 0;

  for (let skip = 0; ; skip += BATCH) {
    const rows = await prisma.transaction.findMany({ orderBy: { id: "asc" }, skip, take: BATCH, select: { id: true, userId: true, narrationEnc: true, overrideDescEnc: true, aiDescEnc: true } });
    if (!rows.length) break;
    for (const r of rows) {
      try {
        const data: Record<string, string | null> = {};
        const n = upgrade(r.narrationEnc, r.userId, "Transaction.narration");
        const o = upgrade(r.overrideDescEnc, r.userId, "Transaction.overrideDesc");
        const a = upgrade(r.aiDescEnc, r.userId, "Transaction.aiDesc");
        if (n !== undefined) data.narrationEnc = n;
        if (o !== undefined) data.overrideDescEnc = o;
        if (a !== undefined) data.aiDescEnc = a;
        if (Object.keys(data).length) {
          await prisma.transaction.update({ where: { id: r.id }, data });
          changed++;
        }
      } catch (e) {
        failed++;
        console.error(`transaction ${r.id}:`, e instanceof Error ? e.message : e);
      }
    }
  }

  for (const r of await prisma.rule.findMany()) {
    try {
      const k = upgrade(r.payeeKeyEnc, r.userId, "Rule.payeeKey");
      const l = upgrade(r.payeeLabelEnc, r.userId, "Rule.payeeLabel");
      const d = upgrade(r.descriptionEnc, r.userId, "Rule.description");
      if (k !== undefined || l !== undefined || d !== undefined) {
        await prisma.rule.update({ where: { id: r.id }, data: { ...(k ? { payeeKeyEnc: k } : {}), ...(l ? { payeeLabelEnc: l } : {}), ...(d ? { descriptionEnc: d } : {}) } });
        changed++;
      }
    } catch (e) {
      failed++;
      console.error(`rule ${r.id}:`, e instanceof Error ? e.message : e);
    }
  }

  for (const n of await prisma.quickNote.findMany()) {
    try {
      const v = upgrade(n.noteEnc, n.userId, "QuickNote.note");
      if (v) {
        await prisma.quickNote.update({ where: { id: n.id }, data: { noteEnc: v } });
        changed++;
      }
    } catch (e) {
      failed++;
      console.error(`note ${n.id}:`, e instanceof Error ? e.message : e);
    }
  }

  console.log(`re-encrypted ${changed} rows; ${failed} failed`);
  await prisma.$disconnect();
  if (failed) process.exit(1);
}

run().catch((e) => {
  console.error(e);
  process.exit(1);
});
