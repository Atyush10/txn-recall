import { prisma } from "@/server/db";
import { HttpError, json, userRoute } from "@/server/http";

export const DELETE = userRoute<{ id: string }>(async (_req, user, { params }) => {
  const { id } = await params;
  const r = await prisma.statement.deleteMany({ where: { id, userId: user.id } });
  if (!r.count) throw new HttpError(404, "Not found");
  return json({ ok: true });
});
