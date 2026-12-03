import { json, userRoute } from "@/server/http";
import { loadRules } from "@/server/repo";

export const GET = userRoute(async (_req, user) => {
  const rules = await loadRules(user.id);
  return json({ rules: rules.map(({ payeeKey: _k, ...r }) => r) });
});
