/**
 * Logical backup to an ENCRYPTED, tamper-evident file (AES-256-GCM over gzip'd JSONL, key = BACKUP_KEY).
 * Sessions, login/verification tokens and rate-limit rows are NOT backed up: a restore must never
 * bring back revoked sessions or old links. The dump runs inside one snapshot transaction.
 * Works on SQLite and Postgres. In production, ALSO keep your provider's snapshots/PITR or pg_dump;
 * this file is the portable, tested restore path (and the SQLite → Postgres migration path).
 *   tsx --env-file=.env scripts/backup.ts backups/recall-2026-12-02.jsonl.gz
 */
import { createWriteStream } from "node:fs";
import { mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { createGzip } from "node:zlib";
import { chmodSync } from "node:fs";
import { createCipheriv, randomBytes } from "node:crypto";
import { Prisma, PrismaClient } from "@prisma/client";

export const TABLES = ["User", "Statement", "Transaction", "Rule", "QuickNote", "Budget", "Consent"] as const;
export const MAGIC = Buffer.from("RCLBK1");
const delegate = (p: PrismaClient, t: string) => (p as unknown as Record<string, { findMany: (a: object) => Promise<Record<string, unknown>[]> }>)[t[0].toLowerCase() + t.slice(1)];
const enc = (_k: string, v: unknown) => (typeof v === "bigint" ? { $bigint: v.toString() } : v);

async function main() {
  const out = process.argv[2] ?? `backups/recall-${new Date().toISOString().replace(/[:.]/g, "-")}.bak`;
  const key = Buffer.from(process.env.BACKUP_KEY ?? "", "base64");
  if (key.length !== 32) throw new Error("BACKUP_KEY must be 32 random bytes, base64 (keep it separate from the app keys)");
  mkdirSync(dirname(out), { recursive: true, mode: 0o700 });
  const prisma = new PrismaClient();
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv, { authTagLength: 16 });
  cipher.setAAD(MAGIC);
  const gz = createGzip();
  const file = createWriteStream(out, { mode: 0o600 });
  file.write(Buffer.concat([MAGIC, iv])); // header: magic + IV; the 16-byte auth tag is appended at the end
  gz.pipe(cipher).pipe(file, { end: false });
  const counts: Record<string, number> = {};
  gz.write(JSON.stringify({ $meta: { createdAt: new Date().toISOString(), prisma: Prisma.prismaVersion.client, tables: TABLES } }) + "\n");
  const pg = /^postgres/.test(process.env.DATABASE_URL ?? "");
  // One snapshot for the whole dump, so rows created mid-backup can't break foreign keys on restore
  await prisma.$transaction(
    async (tx) => {
      for (const t of TABLES) {
        counts[t] = 0;
        for (let skip = 0; ; skip += 1000) {
          const rows = await delegate(tx as unknown as PrismaClient, t).findMany({ skip, take: 1000, orderBy: { id: "asc" } });
          if (!rows.length) break;
          for (const r of rows) gz.write(JSON.stringify({ t, r }, enc) + "\n");
          counts[t] += rows.length;
        }
      }
    },
    { isolationLevel: (pg ? "RepeatableRead" : "Serializable") as "Serializable", timeout: 30 * 60 * 1000, maxWait: 60_000 },
  );
  gz.write(JSON.stringify({ $counts: counts }) + "\n");
  gz.end();
  await new Promise<void>((r) => cipher.on("end", () => r()));
  file.end(cipher.getAuthTag());
  await new Promise<void>((r) => file.on("close", () => r()));
  chmodSync(out, 0o600);
  await prisma.$disconnect();
  console.log(`backup written: ${out}`);
  console.log(JSON.stringify(counts));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
