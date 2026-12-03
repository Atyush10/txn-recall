import { z } from "zod";
import { prisma } from "@/server/db";
import { HttpError, json, limit, parseJson, userRoute } from "@/server/http";
import { verifyPassword } from "@/server/passwords";
import { destroySession } from "@/server/session";
import { password } from "@/server/schemas";
import { sendEmail } from "@/server/mailer";

const Body = z.object({ password, confirm: z.literal("DELETE") });

/** Right to erasure: deletes the user and (by cascade) every statement, transaction, rule, note, budget, consent and session. */
export const DELETE = userRoute(async (req, user) => {
  await limit(`delete:${user.id}`, 5, 900);
  const b = await parseJson(req, Body);
  const row = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (!(await verifyPassword(row.passwordHash, b.password))) throw new HttpError(400, "Password is incorrect");
  await destroySession();
  await prisma.user.delete({ where: { id: user.id } });
  void sendEmail(user.email, "Your Recall account has been deleted", "Your Recall account and all its statements, transactions, rules, notes and budgets have been permanently deleted. If you didn't do this, contact us immediately via the Contact page.").catch(() => {});
  return json({ ok: true });
});
