import { z } from "zod";
import { prisma } from "@/server/db";
import { HttpError, json, parseJson, userRoute } from "@/server/http";
import { aiConfigured } from "@/server/ai";
import { AI_CONSENT_VERSION, recordConsent } from "@/server/users";

export const GET = userRoute(async (_req, user) =>
  json({ email: user.email, name: user.name, aiEnabled: user.aiEnabled, isDemo: user.isDemo, aiAvailable: aiConfigured() && !user.isDemo }),
);

const Body = z.object({ name: z.string().trim().max(60).optional(), aiEnabled: z.boolean().optional() });

export const PATCH = userRoute(async (req, user) => {
  const b = await parseJson(req, Body);
  if (b.aiEnabled && user.isDemo) throw new HttpError(403, "AI suggestions are off for sample data");
  if (b.aiEnabled && !aiConfigured()) throw new HttpError(400, "AI suggestions aren't available on this server");
  await prisma.user.update({ where: { id: user.id }, data: { ...(b.name !== undefined ? { name: b.name || null } : {}), ...(b.aiEnabled !== undefined ? { aiEnabled: b.aiEnabled } : {}) } });
  if (b.aiEnabled !== undefined && b.aiEnabled !== user.aiEnabled) {
    await recordConsent(user.id, "ai_processing", AI_CONSENT_VERSION, b.aiEnabled);
    // Withdrawing consent also deletes stored AI output (purpose limitation)
    if (!b.aiEnabled) await prisma.transaction.updateMany({ where: { userId: user.id }, data: { aiDescEnc: null, aiCategory: null } });
  }
  return json({ ok: true });
});
