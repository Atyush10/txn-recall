import "server-only";
import { prisma } from "./db";

export const PRIVACY_VERSION = "2026-12";
export const AI_CONSENT_VERSION = "2026-12";

export async function recordConsent(userId: string, kind: "privacy_notice" | "ai_processing", version: string, granted: boolean) {
  await prisma.consent.create({ data: { userId, kind, version, granted } });
}
