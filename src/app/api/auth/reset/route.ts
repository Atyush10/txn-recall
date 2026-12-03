import { z } from "zod";
import { prisma } from "@/server/db";
import { HttpError, clientIp, json, limit, parseJson, publicRoute } from "@/server/http";
import { sha256 } from "@/server/crypto";
import { hashPassword, passwordProblem } from "@/server/passwords";
import { createSession, revokeAllSessions } from "@/server/session";
import { password } from "@/server/schemas";

const Body = z.object({ token: z.string().min(20).max(100), password });

export const POST = publicRoute(async (req) => {
  await limit(`reset:ip:${clientIp(req)}`, 10, 3600);
  const b = await parseJson(req, Body);
  const rec = await prisma.passwordResetToken.findUnique({ where: { id: sha256(b.token) }, include: { user: true } });
  if (!rec || rec.usedAt || rec.expiresAt < new Date()) throw new HttpError(400, "This reset link is invalid or has expired.");
  const problem = passwordProblem(b.password, rec.user.email);
  if (problem) throw new HttpError(400, problem);
  const passwordHash = await hashPassword(b.password);
  await prisma.$transaction(async (tx) => {
    // Atomic single use: only one concurrent request can flip usedAt
    const claimed = await tx.passwordResetToken.updateMany({ where: { id: rec.id, usedAt: null, expiresAt: { gt: new Date() } }, data: { usedAt: new Date() } });
    if (claimed.count !== 1) throw new HttpError(400, "This reset link is invalid or has expired.");
    await tx.user.update({ where: { id: rec.userId }, data: { passwordHash } });
    await tx.passwordResetToken.deleteMany({ where: { userId: rec.userId, id: { not: rec.id } } });
  });
  await prisma.emailVerificationToken.deleteMany({ where: { userId: rec.userId } });
  await revokeAllSessions(rec.userId);
  await createSession(rec.userId);
  return json({ ok: true });
});
