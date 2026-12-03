import { z } from "zod";
import { prisma } from "@/server/db";
import { HttpError, clientIp, json, limit, parseJson, publicRoute } from "@/server/http";
import { dummyHash, verifyPassword } from "@/server/passwords";
import { clearLimit, rateLimit } from "@/server/ratelimit";
import { createSession, destroySession } from "@/server/session";
import { email, password } from "@/server/schemas";

const Body = z.object({ email, password });
const WINDOW = 900;
const TOO_MANY = "Too many failed attempts. Please wait and try again.";

export const POST = publicRoute(async (req) => {
  const ip = clientIp(req);
  // Per-IP first: a single client that's already throttled must not consume the shared global budget.
  await limit(`login:ip:${ip}`, 30, WINDOW);
  const b = await parseJson(req, Body);
  // Charge the failure counters BEFORE the slow password check, so parallel bursts can't exceed the cap.
  // They're cleared on success, so a user who knows their password is never locked out from their own IP.
  const perIp = `loginfail:${b.email}:${ip}`;
  const perEmail = `loginfail:${b.email}`;
  for (const [key, max] of [[perIp, 5], [perEmail, 25]] as const) {
    const r = await rateLimit(key, max, WINDOW);
    if (!r.ok) throw new HttpError(429, TOO_MANY, { retryAfter: r.retryAfter });
  }
  await limit(`login:global`, 2000, WINDOW); // caps total argon2 work across all clients
  const user = await prisma.user.findUnique({ where: { email: b.email } });
  // Unverified accounts have no usable password yet; treat them exactly like unknown emails
  const usable = !!user?.emailVerifiedAt && !user.passwordHash.startsWith("!");
  const ok = usable ? await verifyPassword(user!.passwordHash, b.password) : (await verifyPassword(await dummyHash(), b.password), false);
  if (!user || !ok) throw new HttpError(401, "Email or password is incorrect");
  await Promise.all([clearLimit(perIp), clearLimit(perEmail)]);
  await destroySession(); // drop any session the browser already had (no orphaned sessions)
  await createSession(user.id);
  return json({ ok: true });
});
