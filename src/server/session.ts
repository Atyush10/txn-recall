import "server-only";
import { cookies } from "next/headers";
import { prisma } from "./db";
import { randomToken, sha256 } from "./crypto";

export const IDLE_MS = 12 * 60 * 60 * 1000; // 12 h idle timeout
export const ABSOLUTE_MS = 7 * 24 * 60 * 60 * 1000; // 7 d absolute lifetime
const TOUCH_EVERY_MS = 5 * 60 * 1000;

export const COOKIE = process.env.NODE_ENV === "production" ? "__Host-recall_session" : "recall_session";

export async function createSession(userId: string): Promise<void> {
  const token = randomToken(32);
  const now = Date.now();
  await prisma.session.create({ data: { id: sha256(token), userId, expiresAt: new Date(now + ABSOLUTE_MS) } });
  (await cookies()).set(COOKIE, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: ABSOLUTE_MS / 1000,
  });
}

export interface SessionUser {
  id: string;
  email: string;
  name: string | null;
  aiEnabled: boolean;
  isDemo: boolean;
  sessionId: string;
}

export async function currentUser(): Promise<SessionUser | null> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!token || token.length > 100) return null;
  const id = sha256(token);
  const s = await prisma.session.findUnique({ where: { id }, include: { user: true } });
  if (!s || !s.user.emailVerifiedAt) return null;
  const now = Date.now();
  if (s.expiresAt.getTime() < now || s.lastSeenAt.getTime() + IDLE_MS < now) {
    await prisma.session.delete({ where: { id } }).catch(() => {});
    return null;
  }
  if (now - s.lastSeenAt.getTime() > TOUCH_EVERY_MS) {
    await prisma.session.update({ where: { id }, data: { lastSeenAt: new Date(now) } }).catch(() => {});
  }
  return { id: s.user.id, email: s.user.email, name: s.user.name, aiEnabled: s.user.aiEnabled, isDemo: s.user.isDemo, sessionId: id };
}

export async function destroySession(): Promise<void> {
  const jar = await cookies();
  const token = jar.get(COOKIE)?.value;
  if (token) await prisma.session.deleteMany({ where: { id: sha256(token) } });
  jar.delete(COOKIE);
}

export async function revokeAllSessions(userId: string, exceptId?: string) {
  await prisma.session.deleteMany({ where: { userId, ...(exceptId ? { id: { not: exceptId } } : {}) } });
}
