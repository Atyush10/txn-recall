import { z } from "zod";
import { after } from "next/server";
import { reportError } from "@/server/observability";
import { clientIp, json, limit, parseJson, publicRoute } from "@/server/http";
import { resendVerification } from "@/server/verification";
import { email } from "@/server/schemas";

const Body = z.object({ email });

export const POST = publicRoute(async (req) => {
  await limit(`resend:ip:${clientIp(req)}`, 5, 3600);
  const b = await parseJson(req, Body);
  await limit(`resend:email:${b.email}`, 3, 3600);
  after(() => resendVerification(b.email).catch((e) => reportError(e, { route: "/api/auth/resend", kind: "background" })));
  return json({ ok: true, message: "If that email has an unfinished signup, we've sent instructions." });
});
