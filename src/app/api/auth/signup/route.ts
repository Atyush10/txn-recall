import { z } from "zod";
import { after } from "next/server";
import { reportError } from "@/server/observability";
import { HttpError, clientIp, json, limit, parseJson, publicRoute } from "@/server/http";
import { passwordProblem } from "@/server/passwords";
import { processSignup } from "@/server/verification";
import { email, password } from "@/server/schemas";

const Body = z.object({
  email,
  password,
  name: z.string().trim().max(60).optional(),
  acceptPrivacy: z.literal(true, { error: "Please accept the privacy notice and terms" }),
  confirmAdult: z.literal(true, { error: "You must be 18 or older" }),
});

const SIGNUP_MESSAGE = "Check your inbox — we've sent a link to confirm your email and finish creating your account.";

/**
 * Same 202 response whether or not the email is registered (no enumeration). The account is only usable
 * after the email owner opens the link and re-enters the password chosen here.
 */
export const POST = publicRoute(async (req) => {
  // Incident kill switch (see docs/BREACH-RUNBOOK.md)
  if (process.env.SIGNUPS_DISABLED === "true") throw new HttpError(503, "Sign-ups are temporarily paused. Please try again later.");
  await limit(`signup:ip:${clientIp(req)}`, 5, 3600);
  const b = await parseJson(req, Body);
  const problem = passwordProblem(b.password, b.email);
  if (problem) throw new HttpError(400, problem);
  await limit(`signup:email:${b.email}`, 5, 3600);
  await limit(`signup:global`, 300, 3600); // charged only for valid requests that passed per-IP and per-email limits
  // after(): runs once the response is sent, and is kept alive on serverless platforms
  after(() => processSignup(b.email, b.password, b.name).catch((e) => reportError(e, { route: "/api/auth/signup", kind: "background" })));
  return json({ ok: true, message: SIGNUP_MESSAGE }, { status: 202 });
});
