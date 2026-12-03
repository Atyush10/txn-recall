import { json, userRoute } from "@/server/http";
import { loadEnriched } from "@/server/repo";

export const GET = userRoute(async (_req, user) => {
  const { txns } = await loadEnriched(user.id);
  return json({ txns });
});
