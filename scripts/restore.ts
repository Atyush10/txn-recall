/**
 * Restores an encrypted backup made by scripts/backup.ts into an EMPTY database (run migrations first).
 * The file is authenticated (AES-GCM): any tampering aborts the restore before a single row is written.
 * Then verifies row counts match and every encrypted field decrypts with the configured keys.
 * Users must sign in again afterwards (sessions/tokens are never in backups).
 *   DATABASE_URL=<target> tsx --env-file=.env scripts/restore.ts backups/file.jsonl.gz
 */
import { createReadStream, openSync, readSync, fstatSync, closeSync } from "node:fs";
import { createDecipheriv } from "node:crypto";
import { Readable } from "node:stream";
import { createGunzip } from "node:zlib";
import { createInterface } from "node:readline";
import { Prisma, PrismaClient } from "@prisma/client";
import { decrypt, type Column } from "../src/server/crypto-core";

const TABLES = ["User", "Statement", "Transaction", "Rule", "QuickNote", "Budget", "Consent"];
const MAGIC = Buffer.from("RCLBK1");

/** Decrypts and authenticates the whole file first; returns the plaintext gzip stream only if the tag verifies. */
function openBackup(file: string, key: Buffer): Readable {
  const fd = openSync(file, "r");
  const size = fstatSync(fd).size;
  const head = Buffer.alloc(MAGIC.length + 12);
  readSync(fd, head, 0, head.length, 0);
  if (!head.subarray(0, MAGIC.length).equals(MAGIC)) throw new Error("Not a Recall backup (bad header)");
  const tag = Buffer.alloc(16);
  readSync(fd, tag, 0, 16, size - 16);
  closeSync(fd);
  const d = createDecipheriv("aes-256-gcm", key, head.subarray(MAGIC.length), { authTagLength: 16 });
  d.setAAD(MAGIC);
  d.setAuthTag(tag);
  return createReadStream(file, { start: head.length, end: size - 17 }).pipe(d);
}
type Delegate = { createMany: (a: { data: object[] }) => Promise<{ count: number }>; count: () => Promise<number>; findMany: (a: object) => Promise<Record<string, unknown>[]> };
const delegate = (p: PrismaClient, t: string) => (p as unknown as Record<string, Delegate>)[t[0].toLowerCase() + t.slice(1)];

const dateFields = new Map(Prisma.dmmf.datamodel.models.map((m) => [m.name, new Set(m.fields.filter((f) => f.type === "DateTime").map((f) => f.name))]));
const revive = (t: string, r: Record<string, unknown>) => {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(r)) {
    if (v && typeof v === "object" && "$bigint" in (v as object)) out[k] = BigInt((v as { $bigint: string }).$bigint);
    else if (v != null && dateFields.get(t)?.has(k)) out[k] = new Date(v as string);
    else out[k] = v;
  }
  return out;
};

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error("usage: restore <backup.jsonl.gz>");
  const key = Buffer.from(process.env.BACKUP_KEY ?? "", "base64");
  if (key.length !== 32) throw new Error("BACKUP_KEY must be the 32-byte base64 key used for the backup");
  // Pass 1: authenticate the entire file before touching the database
  const chunks: Buffer[] = [];
  for await (const c of openBackup(file, key)) chunks.push(c as Buffer);
  const plain = Buffer.concat(chunks);
  const prisma = new PrismaClient();
  for (const t of TABLES) if ((await delegate(prisma, t).count()) > 0) throw new Error(`Refusing: target table ${t} is not empty`);

  const buf = new Map<string, object[]>(TABLES.map((t) => [t, []]));
  let expected: Record<string, number> = {};
  const rl = createInterface({ input: Readable.from(plain).pipe(createGunzip()), crlfDelay: Infinity });
  // Parents before children: flushing a table first flushes every table before it in TABLES (FK order),
  // otherwise a full batch of Transactions could be written before its Statements.
  const flush = async (t: string) => {
    for (const parent of TABLES.slice(0, TABLES.indexOf(t) + 1)) {
      const rows = buf.get(parent)!;
      if (rows.length) await delegate(prisma, parent).createMany({ data: rows.splice(0) });
    }
  };
  for await (const line of rl) {
    if (!line) continue;
    const o = JSON.parse(line);
    if (o.$counts) expected = o.$counts;
    if (!o.t) continue;
    if (!TABLES.includes(o.t)) throw new Error(`Refusing: backup contains table ${o.t}, which is never restored (sessions/tokens)`);
    buf.get(o.t)!.push(revive(o.t, o.r));
    if (buf.get(o.t)!.length >= 500) await flush(o.t);
  }
  for (const t of TABLES) await flush(t); // backup is written in FK order, so this order is safe

  // Verify 1: row counts
  const actual: Record<string, number> = {};
  for (const t of TABLES) actual[t] = await delegate(prisma, t).count();
  const mismatched = TABLES.filter((t) => (expected[t] ?? 0) !== actual[t]);

  // Verify 2: every encrypted field decrypts (keys present, AAD binding intact)
  let decrypted = 0, undecryptable = 0;
  const check = (v: unknown, userId: string, column: Column) => {
    if (typeof v !== "string") return;
    try { decrypt(v, { userId, column }); decrypted++; } catch { undecryptable++; }
  };
  for (const r of await delegate(prisma, "Transaction").findMany({})) {
    check(r.narrationEnc, r.userId as string, "Transaction.narration");
    check(r.overrideDescEnc, r.userId as string, "Transaction.overrideDesc");
    check(r.aiDescEnc, r.userId as string, "Transaction.aiDesc");
  }
  for (const r of await delegate(prisma, "Rule").findMany({})) {
    check(r.payeeKeyEnc, r.userId as string, "Rule.payeeKey");
    check(r.payeeLabelEnc, r.userId as string, "Rule.payeeLabel");
    check(r.descriptionEnc, r.userId as string, "Rule.description");
  }
  for (const r of await delegate(prisma, "QuickNote").findMany({})) check(r.noteEnc, r.userId as string, "QuickNote.note");

  await prisma.$disconnect();
  console.log(JSON.stringify({ restored: actual, countMismatches: mismatched, decrypted, undecryptable }));
  if (mismatched.length || undecryptable) process.exit(1);
  console.log("RESTORE VERIFIED");
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
