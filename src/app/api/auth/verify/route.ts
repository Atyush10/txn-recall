import { z } from "zod";
import { prisma } from "@/server/db";
import { HttpError, clientIp, json, limit, parseJson, publicRoute } from "@/server/http";
import { sha256 } from "@/server/crypto";
import { verifyPassword } from "@/server/passwords";
import { createSession, revokeAllSessions } from "@/server/session";
import { PRIVACY_VERSION, recordConsent } from "@/server/users";
import { password } from "@/server/schemas";

const Body = z.object({ token: z.string().min(20).max(100), password });
const MAX_ATTEMPTS = 5;
const INVALID = "This confirmation link is invalid or has expired. Please sign up again.";

export const POST = publicRoute(async (req) => {
  await limit(`verify:ip:${clientIp(req)}`, 20, 3600);
  const b = await parseJson(req, Body);
  const id = sha256(b.token);
  const rec = await prisma.emailVerificationToken.findUnique({ where: { id }, include: { user: true } });
  if (!rec || rec.expiresAt < new Date() || rec.attempts >= MAX_ATTEMPTS) throw new HttpError(400, INVALID);
  if (rec.user.emailVerifiedAt) {
    // A stray link must never change the password of an account that's already confirmed
    await prisma.emailVerificationToken.deleteMany({ where: { userId: rec.userId } });
    throw new HttpError(400, INVALID);
  }
  // Charge the attempt before the slow check so parallel guesses can't exceed the cap
  const charged = await prisma.emailVerificationToken.updateMany({ where: { id, attempts: { lt: MAX_ATTEMPTS } }, data: { attempts: { increment: 1 } } });
  if (charged.count !== 1) throw new HttpError(400, INVALID);
  if (!(await verifyPassword(rec.passwordHash, b.password))) throw new HttpError(400, "That isn't the password you chose when signing up.");
  await prisma.$transaction(async (tx) => {
    // Atomic single use
    const del = await tx.emailVerificationToken.deleteMany({ where: { id } });
    if (del.count !== 1) throw new HttpError(400, INVALID);
    await tx.user.update({
      where: { id: rec.userId },
      data: { passwordHash: rec.passwordHash, emailVerifiedAt: new Date(), ...(rec.name ? { name: rec.name } : {}) },
    });
    await tx.emailVerificationToken.deleteMany({ where: { userId: rec.userId } });
  });
  await recordConsent(rec.userId, "privacy_notice", PRIVACY_VERSION, true);
  await revokeAllSessions(rec.userId);
  await createSession(rec.userId);
  return json({ ok: true });
});
