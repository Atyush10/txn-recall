import { z } from "zod";
import { after } from "next/server";
import { reportError } from "@/server/observability";
import { prisma } from "@/server/db";
import { clientIp, json, limit, parseJson, publicRoute } from "@/server/http";
import { randomToken, sha256 } from "@/server/crypto";
import { sendEmail } from "@/server/mailer";
import { email } from "@/server/schemas";

const Body = z.object({ email });
const TTL_MS = 30 * 60 * 1000;

/** Always returns the same response so it can't be used to discover registered emails. */
export const POST = publicRoute(async (req) => {
  await limit(`forgot:ip:${clientIp(req)}`, 5, 3600);
  const b = await parseJson(req, Body);
  await limit(`forgot:email:${b.email}`, 3, 3600);
  await limit(`forgot:global`, 500, 3600);
  // Do the user-dependent work after responding so latency doesn't reveal whether the email exists
  after(() => issueReset(b.email).catch((e) => reportError(e, { route: "/api/auth/forgot", kind: "background" })));
  return json({ ok: true, message: "If an account exists for that email, we've sent a reset link." });
});

async function issueReset(addr: string) {
  const user = await prisma.user.findUnique({ where: { email: addr }, select: { id: true, email: true, emailVerifiedAt: true } });
  if (user?.emailVerifiedAt) {
    const token = randomToken(32);
    await prisma.passwordResetToken.deleteMany({ where: { userId: user.id } });
    await prisma.passwordResetToken.create({ data: { id: sha256(token), userId: user.id, expiresAt: new Date(Date.now() + TTL_MS) } });
    const url = `${process.env.APP_URL ?? "http://localhost:3012"}/reset?token=${encodeURIComponent(token)}`;
    await sendEmail(user.email, "Reset your Recall password", `Use this link within 30 minutes to reset your password:\n\n${url}\n\nIf you didn't ask for this, you can ignore this email.`);
  }
}
