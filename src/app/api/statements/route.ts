import { prisma } from "@/server/db";
import { HttpError, json, limit, readBody, userRoute } from "@/server/http";
import { measureUpload } from "@/server/metrics";
import { importStatement } from "@/server/statements";

const MAX_BYTES = 5 * 1024 * 1024;

export const GET = userRoute(async (_req, user) => {
  const rows = await prisma.statement.findMany({ where: { userId: user.id }, orderBy: { uploadedAt: "desc" } });
  return json({ statements: rows.map(({ userId: _u, ...s }) => s) });
});

export const POST = userRoute(async (req, user) => {
  await limit(`upload:${user.id}`, 30, 3600);
  const body = await readBody(req, MAX_BYTES + 64 * 1024).catch(() => {
    throw new HttpError(413, "File is larger than 5 MB");
  });
  const form = await new Request(req.url, { method: "POST", headers: req.headers, body: Buffer.from(body) }).formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new HttpError(400, "Attach a CSV file");
  if (file.size > MAX_BYTES) throw new HttpError(413, "File is larger than 5 MB");
  if (!/\.(csv|txt)$/i.test(file.name) && !/csv|text\/plain/.test(file.type)) throw new HttpError(415, "Upload a CSV export of your statement (PDF support is coming)");
  const text = await file.text();
  const result = await importStatement(user.id, file.name, text);
  if (result.statementId) await measureUpload(user.id, result.statementId, user.isDemo);
  return json(result, { status: result.statementId ? 201 : 200 });
});
