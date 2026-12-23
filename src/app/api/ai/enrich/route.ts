import { prisma } from "@/server/db";
import { HttpError, json, limit, userRoute } from "@/server/http";
import { aiClassify, aiConfigured } from "@/server/ai";
import { encrypt } from "@/server/crypto";
import { loadEnriched } from "@/server/repo";

/** Runs the opt-in AI fallback over lines the rules engine left at Low confidence. */
export const POST = userRoute(async (_req, user) => {
  if (user.isDemo) throw new HttpError(403, "AI suggestions are off for sample data");
  if (!aiConfigured()) throw new HttpError(400, "AI suggestions aren't available on this server");
  if (!user.aiEnabled) throw new HttpError(403, "Turn on AI suggestions in Settings first");
  await limit(`ai:${user.id}`, 10, 3600);
  const { txns } = await loadEnriched(user.id);
  const todo = txns.filter((t) => t.confidence === "low" && t.source !== "ai").slice(0, 40);
  if (!todo.length) return json({ ok: true, labelled: 0 });
  const { results: guesses, failed } = await aiClassify(todo.map((t) => ({ id: t.id, narration: t.narration, amount: t.amount })));
  await prisma.$transaction(
    [...guesses].map(([id, g]) =>
      prisma.transaction.updateMany({ where: { id, userId: user.id }, data: { aiDescEnc: encrypt(g.description, { userId: user.id, column: "Transaction.aiDesc" }), aiCategory: g.category } }),
    ),
  );
  if (failed && !guesses.size) throw new HttpError(502, "The AI service didn't respond. Please try again in a few minutes.");
  return json({ ok: true, labelled: guesses.size, remaining: Math.max(0, txns.filter((t) => t.confidence === "low").length - guesses.size) });
});
