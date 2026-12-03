import { z } from "zod";
import { prisma } from "@/server/db";
import { HttpError, json, parseJson, userRoute } from "@/server/http";
import { blindIndex, decryptSafe, encrypt } from "@/server/crypto";
import { decodeNarration } from "@/lib/engine/decode";
import { payeeKeyOf, ruleableKey } from "@/lib/engine/enrich";
import { toRupees } from "@/server/repo";
import { category, text } from "@/server/schemas";

const Body = z.object({ description: text(80), category, applyToPayee: z.boolean().default(false) });

export const PATCH = userRoute<{ id: string }>(async (req, user, { params }) => {
  const { id } = await params;
  const b = await parseJson(req, Body);
  const row = await prisma.transaction.findFirst({ where: { id, userId: user.id } });
  if (!row) throw new HttpError(404, "Not found");

  if (b.applyToPayee) {
    const narration = decryptSafe(row.narrationEnc, { userId: user.id, column: "Transaction.narration" });
    const { key, label } = payeeKeyOf({ id, date: row.date, narration, amount: toRupees(row.amountPaise) }, decodeNarration(narration));
    if (!ruleableKey(key)) throw new HttpError(400, "This line has no recognisable payee, so it can't be turned into a rule. Save it just for this transaction instead.");
    const payeeKeyHash = blindIndex(`${user.id}|${key}`);
    await prisma.$transaction([
      prisma.rule.upsert({
        where: { userId_payeeKeyHash: { userId: user.id, payeeKeyHash } },
        create: { userId: user.id, payeeKeyHash, payeeKeyEnc: encrypt(key, { userId: user.id, column: "Rule.payeeKey" }), payeeLabelEnc: encrypt(label, { userId: user.id, column: "Rule.payeeLabel" }), descriptionEnc: encrypt(b.description, { userId: user.id, column: "Rule.description" }), category: b.category },
        update: { descriptionEnc: encrypt(b.description, { userId: user.id, column: "Rule.description" }), category: b.category, payeeLabelEnc: encrypt(label, { userId: user.id, column: "Rule.payeeLabel" }) },
      }),
      // The rule now governs this line; drop any one-off edit so the two don't disagree
      prisma.transaction.updateMany({ where: { id, userId: user.id }, data: { overrideDescEnc: null, overrideCategory: null } }),
    ]);
    return json({ ok: true, rule: true });
  }
  await prisma.transaction.updateMany({ where: { id, userId: user.id }, data: { overrideDescEnc: encrypt(b.description, { userId: user.id, column: "Transaction.overrideDesc" }), overrideCategory: b.category } });
  return json({ ok: true, rule: false });
});

/** Clears a one-off edit so the line falls back to rules / automatic labelling. */
export const DELETE = userRoute<{ id: string }>(async (_req, user, { params }) => {
  const { id } = await params;
  const r = await prisma.transaction.updateMany({ where: { id, userId: user.id }, data: { overrideDescEnc: null, overrideCategory: null } });
  if (!r.count) throw new HttpError(404, "Not found");
  return json({ ok: true });
});
