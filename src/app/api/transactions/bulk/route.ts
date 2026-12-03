import { z } from "zod";
import { prisma } from "@/server/db";
import { json, parseJson, userRoute } from "@/server/http";
import { encrypt } from "@/server/crypto";
import { category, text } from "@/server/schemas";

const Body = z.object({ ids: z.array(z.string().min(1).max(40)).min(1).max(500), description: text(80), category });

export const POST = userRoute(async (req, user) => {
  const b = await parseJson(req, Body);
  const r = await prisma.transaction.updateMany({
    where: { id: { in: b.ids }, userId: user.id },
    data: { overrideDescEnc: encrypt(b.description, { userId: user.id, column: "Transaction.overrideDesc" }), overrideCategory: b.category },
  });
  return json({ ok: true, updated: r.count });
});
