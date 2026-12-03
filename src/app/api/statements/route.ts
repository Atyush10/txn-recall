import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db";
import { HttpError, json, limit, readBody, userRoute } from "@/server/http";
import { blindIndex, encrypt } from "@/server/crypto";
import { maskSensitive } from "@/server/mask";
import { toPaise } from "@/server/repo";
import { parseStatement } from "@/lib/parse";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_ROWS = 5000;
const MAX_TXNS_PER_USER = 50_000;

export const GET = userRoute(async (_req, user) => {
  const rows = await prisma.statement.findMany({ where: { userId: user.id }, orderBy: { uploadedAt: "desc" } });
  return json({ statements: rows.map(({ userId: _u, ...s }) => s) });
});

export const POST = userRoute(async (req, user) => {
  await limit(`upload:${user.id}`, 30, 3600);
  const body = await readBody(req, MAX_BYTES + 64 * 1024).catch(() => {
    throw new HttpError(413, "File is larger than 5 MB");
  });
  const form = await new Request(req.url, { method: "POST", headers: req.headers, body: Buffer.from(body) }).formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Attach a CSV file");
  if (file.size > MAX_BYTES) throw new HttpError(413, "File is larger than 5 MB");
  if (!/\.(csv|txt)$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) throw new HttpError(415, "Upload a CSV export of your statement (PDF support is coming)");
  const existingCount = await prisma.transaction.count({ where: { userId: user.id } });
  if (existingCount >= MAX_TXNS_PER_USER) throw new HttpError(409, "You've reached the transaction limit for one account");
  const text = await file.text();
  if (/\u0000/.test(text.slice(0, 4096))) throw new HttpError(415, "This doesn't look like a CSV file");

  let parsed;
  try {
    parsed = parseStatement(text);
  } catch (e) {
    throw new HttpError(422, e instanceof Error ? e.message : "Couldn't read this statement");
  }
  if (parsed.txns.length > MAX_ROWS) throw new HttpError(413, `Statements are limited to ${MAX_ROWS} rows`);

  // Keyed HMAC over the full line identity (not the 32-bit display id) so distinct lines never collide
  const seen = new Set<string>();
  const withFp = parsed.txns
    .map((t) => ({ t, fp: blindIndex(`${user.id}|${t.date}|${toPaise(t.amount)}|${t.narration}|${t.balance != null ? `b${toPaise(t.balance)}` : `s${t.seq ?? 0}`}`) }))
    .filter(({ fp }) => (seen.has(fp) ? false : (seen.add(fp), true)));
  const existing = new Set(
    (await prisma.transaction.findMany({ where: { userId: user.id, fingerprintHash: { in: withFp.map((x) => x.fp) } }, select: { fingerprintHash: true } })).map((r) => r.fingerprintHash),
  );
  const fresh = withFp.filter((x) => !existing.has(x.fp));
  const fileName = file.name.replace(/[^\w.\- ]+/g, "_").slice(0, 100);

  if (!fresh.length) {
    return json({ ok: true, bank: parsed.bank, added: 0, duplicates: parsed.txns.length, warnings: ["Every transaction in this file is already in your account."] });
  }

  const MAX_PAISE = BigInt("1000000000000000"); // ₹10 trillion — rejects absurd values before they reach the DB
  if (fresh.some(({ t }) => toPaise(Math.abs(t.amount)) > MAX_PAISE)) throw new HttpError(422, "An amount in this file is too large to be real");
  // Do all CPU work (masking, encryption, ids) BEFORE taking the DB write lock; the write itself is one short batch.
  const statementId = `st_${randomUUID()}`;
  const rows = fresh.map(({ t, fp }) => ({
    userId: user.id,
    statementId,
    date: t.date,
    amountPaise: toPaise(t.amount),
    balancePaise: t.balance == null ? null : toPaise(t.balance),
    narrationEnc: encrypt(maskSensitive(t.narration), { userId: user.id, column: "Transaction.narration" }),
    fingerprintHash: fp,
  }));
  const [statement] = await prisma.$transaction([
    prisma.statement.create({
      data: {
        id: statementId,
        userId: user.id,
        bank: parsed.bank,
        fileName,
        periodStart: parsed.txns[0].date,
        periodEnd: parsed.txns[parsed.txns.length - 1].date,
        rowCount: parsed.txns.length,
        addedCount: fresh.length,
      },
    }),
    prisma.transaction.createMany({ data: rows }),
  ]);
  return json({ ok: true, statementId: statement.id, bank: parsed.bank, added: fresh.length, duplicates: parsed.txns.length - fresh.length, warnings: parsed.warnings }, { status: 201 });
});
