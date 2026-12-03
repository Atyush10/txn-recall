import { json, publicRoute } from "@/server/http";
import { destroySession } from "@/server/session";

export const POST = publicRoute(async () => {
  await destroySession();
  return json({ ok: true });
});
