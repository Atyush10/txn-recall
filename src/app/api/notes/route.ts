import { z } from "zod";
import { prisma } from "@/server/db";
import { json, limit, parseJson, userRoute } from "@/server/http";
import { encrypt } from "@/server/crypto";
import { loadNotes, toPaise } from "@/server/repo";
import { category, isoDate, rupees, text } from "@/server/schemas";

export const GET = userRoute(async (_req, user) => json({ notes: await loadNotes(user.id) }));

const Body = z.object({ date: isoDate, amount: rupees, note: text(120), category: category.optional() });

export const POST = userRoute(async (req, user) => {
  await limit(`notes:${user.id}`, 300, 3600);
  const b = await parseJson(req, Body);
  const n = await prisma.quickNote.create({
    data: { userId: user.id, date: b.date, amountPaise: toPaise(b.amount), noteEnc: encrypt(b.note, { userId: user.id, column: "QuickNote.note" }), category: b.category ?? null },
  });
  return json({ ok: true, id: n.id }, { status: 201 });
});
