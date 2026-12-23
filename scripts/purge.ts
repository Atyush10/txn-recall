/** Daily housekeeping: removes expired sessions, used/expired reset tokens and stale rate-limit rows. */
import { PrismaClient } from "@prisma/client";

async function main() {
const prisma = new PrismaClient();
const now = new Date();
const idleCutoff = new Date(now.getTime() - 12 * 60 * 60 * 1000);

const weekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
const dayAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
const [sessions, tokens, limits, verifyTokens, unverified, demos] = await Promise.all([
  prisma.session.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { lastSeenAt: { lt: idleCutoff } }] } }),
  prisma.passwordResetToken.deleteMany({ where: { OR: [{ expiresAt: { lt: now } }, { usedAt: { not: null } }] } }),
  prisma.rateLimit.deleteMany({ where: { windowEnd: { lt: now } } }),
  prisma.emailVerificationToken.deleteMany({ where: { expiresAt: { lt: now } } }),
  // Signups never confirmed within 7 days (they can't hold any data)
  prisma.user.deleteMany({ where: { emailVerifiedAt: null, createdAt: { lt: weekAgo } } }),
  // Sample-statement demo accounts live 24 h; deleting the user cascades to every row it owns
  prisma.user.deleteMany({ where: { isDemo: true, createdAt: { lt: dayAgo } } }),
]);
console.log(`purged: ${sessions.count} sessions, ${tokens.count} reset tokens, ${verifyTokens.count} verification tokens, ${unverified.count} unverified accounts, ${demos.count} demo accounts, ${limits.count} rate-limit rows`);
await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
