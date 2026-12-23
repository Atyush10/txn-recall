import "server-only";
import { prisma } from "./db";
import { loadEnriched } from "./repo";
import { bucketOf } from "@/lib/engine/enrich";

/**
 * Re-counts one upload's lines by bucket and stores the counts (never amounts, text or names).
 * "open" stamps the first time the Review inbox is opened; the inbox counts as cleared the first time
 * no line of this upload still needs review after it was opened.
 */
export async function measureUpload(userId: string, statementId: string, isDemo: boolean, event?: "open") {
  const [{ txns }, own] = await Promise.all([
    loadEnriched(userId),
    prisma.transaction.findMany({ where: { userId, statementId }, select: { id: true } }),
  ]);
  const ids = new Set(own.map((r) => r.id));
  const n = { auto: 0, tagged: 0, review: 0 };
  for (const t of txns) if (ids.has(t.id)) n[bucketOf(t)]++;
  const counts = { totalLines: ids.size, autoDone: n.auto, taggedByUser: n.tagged, stillInReview: n.review };
  const prev = await prisma.uploadMetric.findUnique({ where: { statementId } });
  const now = new Date();
  const openedAt = prev?.inboxOpenedAt ?? (event === "open" ? now : null);
  const clearedAt = prev?.inboxClearedAt ?? (openedAt && n.review === 0 ? now : null);
  await prisma.uploadMetric.upsert({
    where: { statementId },
    create: { statementId, isDemo, ...counts, inboxOpenedAt: openedAt, inboxClearedAt: clearedAt },
    update: { ...counts, inboxOpenedAt: openedAt, inboxClearedAt: clearedAt },
  });
}
