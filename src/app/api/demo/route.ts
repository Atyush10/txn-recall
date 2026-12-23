import { randomUUID } from "node:crypto";
import { prisma } from "@/server/db";
import { clientIp, json, limit, publicRoute } from "@/server/http";
import { createSession, destroySession } from "@/server/session";
import { measureUpload } from "@/server/metrics";
import { importStatement } from "@/server/statements";
import { sampleDemoCsv } from "@/lib/sample";

const DEMO_TTL_MS = 24 * 60 * 60 * 1000;

/** "Try with a sample statement": a throwaway account holding ~150 fictional lines, run through the real upload path. */
export const POST = publicRoute(async (req) => {
  await limit(`demo:ip:${clientIp(req)}`, 5, 3600);
  await limit("demo:global", 300, 3600);
  // Opportunistic cleanup, so expired demos go even if the daily purge isn't scheduled
  await prisma.user.deleteMany({ where: { isDemo: true, createdAt: { lt: new Date(Date.now() - DEMO_TTL_MS) } } });
  // "!" marks an unusable password hash (login rejects it); .invalid can never receive mail
  const user = await prisma.user.create({ data: { email: `demo-${randomUUID()}@demo.invalid`, passwordHash: "!demo", emailVerifiedAt: new Date(), isDemo: true } });
  const { statementId } = await importStatement(user.id, "sample-statement-nov-2026.csv", sampleDemoCsv());
  if (statementId) await measureUpload(user.id, statementId, true);
  await destroySession();
  await createSession(user.id);
  return json({ ok: true }, { status: 201 });
});
