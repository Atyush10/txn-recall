import { z } from "zod";
import { prisma } from "@/server/db";
import { json, limit, parseJson, userRoute } from "@/server/http";
import { measureUpload } from "@/server/metrics";

const Body = z.object({ event: z.enum(["open", "change"]) });

/** The Review inbox reports when it opens and after each save; counts go to the user's latest upload. */
export const POST = userRoute(async (req, user) => {
  await limit(`metric:${user.id}`, 600, 3600);
  const { event } = await parseJson(req, Body);
  const latest = await prisma.statement.findFirst({ where: { userId: user.id }, orderBy: { uploadedAt: "desc" }, select: { id: true } });
  if (latest) await measureUpload(user.id, latest.id, user.isDemo, event === "open" ? "open" : undefined);
  return json({ ok: true });
});
