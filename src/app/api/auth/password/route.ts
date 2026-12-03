import { z } from "zod";
import { prisma } from "@/server/db";
import { HttpError, json, limit, parseJson, userRoute } from "@/server/http";
import { hashPassword, passwordProblem, verifyPassword } from "@/server/passwords";
import { createSession, revokeAllSessions } from "@/server/session";
import { password } from "@/server/schemas";

const Body = z.object({ current: password, next: password });

export const POST = userRoute(async (req, user) => {
  await limit(`pwchange:${user.id}`, 5, 900);
  const b = await parseJson(req, Body);
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(row.passwordHash, b.current))) throw new HttpError(400, "Current password is incorrect");
  const problem = passwordProblem(b.next, user.email);
  if (problem) throw new HttpError(400, problem);
  await prisma.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(b.next) } });
  await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } }); // pending reset links die with the old password
  await prisma.emailVerificationToken.deleteMany({ where: { userId: user.id } });
  await revokeAllSessions(user.id);
  await createSession(user.id);
  return json({ ok: true });
});
