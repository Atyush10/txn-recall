/** TEST/CI helper used by scripts/api-smoke.sh; works on SQLite and Postgres via Prisma. */
import { PrismaClient } from "@prisma/client";
import { assertLocalDatabase } from "./_local-only";

assertLocalDatabase("test-db");

async function main() {
  const prisma = new PrismaClient();
  const cmd = process.argv[2];
  if (cmd === "reset-limits") {
    await prisma.rateLimit.deleteMany({});
  } else if (cmd === "plaintext-count") {
    // Ciphertext is "a1.<v>.<base64url>…" — never contains spaces or "@" (VPAs/narrations always do)
    const n = await prisma.transaction.count({
      where: { OR: [{ NOT: { narrationEnc: { startsWith: "a1." } } }, { narrationEnc: { contains: " " } }, { narrationEnc: { contains: "@" } }] },
    });
    console.log(n);
  } else if (cmd === "fk-enforced") {
    const r = await prisma.$queryRawUnsafe<{ foreign_keys: bigint }[]>("PRAGMA foreign_keys;").catch(() => [{ foreign_keys: BigInt(1) }]); // Postgres: always enforced
    console.log(Number(r[0]?.foreign_keys ?? 1));
  } else if (cmd === "user-id") {
    console.log((await prisma.user.findUnique({ where: { email: process.argv[3] } }))?.id ?? "");
  } else if (cmd === "rows-for-user") {
    const userId = process.argv[3];
    const counts = await Promise.all([
      prisma.user.count({ where: { id: userId } }), prisma.statement.count({ where: { userId } }), prisma.transaction.count({ where: { userId } }),
      prisma.rule.count({ where: { userId } }), prisma.quickNote.count({ where: { userId } }), prisma.budget.count({ where: { userId } }),
      prisma.consent.count({ where: { userId } }), prisma.session.count({ where: { userId } }), prisma.passwordResetToken.count({ where: { userId } }),
      prisma.emailVerificationToken.count({ where: { userId } }),
    ]);
    console.log(counts.reduce((a, b) => a + b, 0));
  } else if (cmd === "metric-for-user") {
    // The measurement row for a user's latest upload: counts and whether the inbox was opened/cleared
    const st = await prisma.statement.findFirst({ where: { userId: process.argv[3] }, orderBy: { uploadedAt: "desc" } });
    const m = st && (await prisma.uploadMetric.findUnique({ where: { statementId: st.id } }));
    console.log(m ? `${m.isDemo ? "demo" : "real"} ${m.totalLines}/${m.autoDone}/${m.taggedByUser}/${m.stillInReview} ${m.inboxOpenedAt ? "opened" : "-"} ${m.inboxClearedAt ? "cleared" : "-"}` : "none");
  } else if (cmd === "age-user") {
    // Back-dates an account so retention rules (demo 24 h, unverified 7 d) can be tested without waiting
    await prisma.user.update({ where: { id: process.argv[3] }, data: { createdAt: new Date(Date.now() - Number(process.argv[4]) * 3600_000) } });
  } else throw new Error(`unknown command ${cmd}`);
  await prisma.$disconnect();
}
main().catch((e) => {
  console.error(e);
  process.exit(1);
});
