import "server-only";
import { prisma } from "./db";
import { sha256 } from "./crypto";

/** Fixed-window limiter stored in the DB so it holds across server instances. */
export async function rateLimit(rawKey: string, limit: number, windowSec: number): Promise<{ ok: boolean; retryAfter: number }> {
  // Keys can contain emails/IPs: store only a hash (data minimisation)
  const [scope] = rawKey.split(":");
  const key = `${scope}:${sha256(rawKey)}`;
  const now = new Date();
  if (Math.random() < 0.01) void prisma.rateLimit.deleteMany({ where: { windowEnd: { lt: now } } }).catch(() => {});
  const windowEnd = new Date(now.getTime() + windowSec * 1000);
  // Atomic single-statement upsert (INSERT … ON CONFLICT on Postgres and SQLite) — no long-held locks.
  let row = await prisma.rateLimit.upsert({ where: { key }, create: { key, count: 1, windowEnd }, update: { count: { increment: 1 } } });
  if (row.windowEnd < now) {
    // Window expired: start a new one. The windowEnd guard makes concurrent resets idempotent.
    await prisma.rateLimit.updateMany({ where: { key, windowEnd: row.windowEnd }, data: { count: 1, windowEnd } });
    row = (await prisma.rateLimit.findUnique({ where: { key } })) ?? { key, count: 1, windowEnd };
  }
  const retryAfter = Math.max(1, Math.ceil((row.windowEnd.getTime() - now.getTime()) / 1000));
  return { ok: row.count <= limit, retryAfter };
}

/** Deletes a counter (e.g. failed-login counter after a successful login). */
export async function clearLimit(rawKey: string): Promise<void> {
  const [scope] = rawKey.split(":");
  await prisma.rateLimit.deleteMany({ where: { key: `${scope}:${sha256(rawKey)}` } });
}

/** Read-only check (used to count only failures, e.g. failed logins). */
export async function isLimited(rawKey: string, limit: number): Promise<{ limited: boolean; retryAfter: number }> {
  const [scope] = rawKey.split(":");
  const row = await prisma.rateLimit.findUnique({ where: { key: `${scope}:${sha256(rawKey)}` } });
  const now = Date.now();
  if (!row || row.windowEnd.getTime() < now) return { limited: false, retryAfter: 0 };
  return { limited: row.count >= limit, retryAfter: Math.ceil((row.windowEnd.getTime() - now) / 1000) };
}
