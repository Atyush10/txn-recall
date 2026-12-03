import "server-only";
import { prisma } from "./db";
import { randomToken, sha256 } from "./crypto";
import { sendEmail } from "./mailer";
import { hashPassword } from "./passwords";

export const VERIFY_TTL_MS = 24 * 60 * 60 * 1000;
const appUrl = () => process.env.APP_URL ?? "http://localhost:3012";

/**
 * Runs after the signup response has been sent, so timing and response are identical
 * whether or not the email is registered (no account enumeration).
 */
export async function processSignup(email: string, password: string, name?: string): Promise<void> {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing?.emailVerifiedAt) {
    await sendEmail(
      email,
      "Someone tried to create a Recall account with your email",
      `Someone (hopefully you) tried to sign up for Recall with this email, but you already have an account.\n\nSign in: ${appUrl()}/login\nForgot your password? ${appUrl()}/forgot\n\nIf this wasn't you, you can ignore this email — nothing has changed.`,
    );
    return;
  }
  // Unverified accounts have no usable password until a link is completed with the password chosen at signup.
  // upsert: two simultaneous first sign-ups for one email don't collide
  const user = existing ?? (await prisma.user.upsert({ where: { email }, create: { email, passwordHash: "!unverified", name: null }, update: {} }));
  if (user.emailVerifiedAt) return;
  // Keep at most 3 live links. Rotate out the OLDEST so a third party who triggered sign-ups for this
  // address can't block the real owner from ever getting a working link.
  const live = await prisma.emailVerificationToken.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, select: { id: true } });
  if (live.length >= 3) await prisma.emailVerificationToken.deleteMany({ where: { id: { in: live.slice(2).map((t) => t.id) } } });
  const token = randomToken(32);
  await prisma.emailVerificationToken.create({
    data: { id: sha256(token), userId: user.id, passwordHash: await hashPassword(password), name: name || null, expiresAt: new Date(Date.now() + VERIFY_TTL_MS) },
  });
  await sendEmail(
    email,
    "Confirm your email for Recall",
    `Welcome to Recall! Confirm your email to finish creating your account (link valid for 24 hours):\n\n${appUrl()}/verify?token=${encodeURIComponent(token)}\n\nYou'll be asked for the password you just chose. If you didn't sign up, ignore this email.`,
  );
}

export async function resendVerification(email: string): Promise<void> {
  const user = await prisma.user.findUnique({ where: { email }, include: { verifyTokens: { orderBy: { createdAt: "desc" }, take: 1 } } });
  if (!user || user.emailVerifiedAt) return;
  // We can't re-send the old link (only its hash is stored); the user must sign up again to set a password.
  await sendEmail(
    email,
    "Finish creating your Recall account",
    `To finish creating your account, sign up again with this email — we'll send a fresh confirmation link:\n\n${appUrl()}/signup\n\nIf you didn't try to sign up, ignore this email.`,
  );
}
