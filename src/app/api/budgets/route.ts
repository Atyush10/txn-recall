import { z } from "zod";
import { prisma } from "@/server/db";
import { json, parseJson, userRoute } from "@/server/http";
import { toPaise, toRupees } from "@/server/repo";
import { category } from "@/server/schemas";

export const GET = userRoute(async (_req, user) => {
  const rows = await prisma.budget.findMany({ where: { userId: user.id } });
  return json({ budgets: Object.fromEntries(rows.map((b) => [b.category, toRupees(b.amountPaise)])) });
});

const Body = z.object({ category, amount: z.number().finite().min(0).max(1_000_000_000) });

export const PUT = userRoute(async (req, user) => {
  const b = await parseJson(req, Body);
  if (b.amount === 0) await prisma.budget.deleteMany({ where: { userId: user.id, category: b.category } });
  else
    await prisma.budget.upsert({
      where: { userId_category: { userId: user.id, category: b.category } },
      create: { userId: user.id, category: b.category, amountPaise: toPaise(b.amount) },
      update: { amountPaise: toPaise(b.amount) },
    });
  return json({ ok: true });
});
