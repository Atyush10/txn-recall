/**
 * TEST/CI ONLY: creates (or resets) a verified user directly in the database so end-to-end tests can run
 * against a production build, where emails are never written to disk. Refuses non-example.com addresses.
 *   tsx --env-file=.env scripts/create-test-user.ts someone@example.com "password here"
 */
import { PrismaClient } from "@prisma/client";
import { assertLocalDatabase } from "./_local-only";

assertLocalDatabase("create-test-user");
import { hash } from "@node-rs/argon2";

async function main() {
  const [email, password] = process.argv.slice(2);
  if (!email || !password) throw new Error("usage: create-test-user <email@example.com> <password>");
  if (!/@example\.com$/i.test(email)) throw new Error("Refusing: test users must use @example.com");
  const prisma = new PrismaClient();
  const passwordHash = await hash(password, { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 });
  await prisma.user.upsert({
    where: { email: email.toLowerCase() },
    create: { email: email.toLowerCase(), passwordHash, emailVerifiedAt: new Date() },
    update: { passwordHash, emailVerifiedAt: new Date() },
  });
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
