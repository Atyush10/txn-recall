/**
 * Error reporting without personal data. Logs one JSON line per error (ship stdout to your log platform)
 * and, if ERROR_WEBHOOK_URL is set (Slack/Teams/PagerDuty-compatible JSON webhook), posts a short alert.
 * Never includes request bodies, narrations, notes, emails, tokens or query strings.
 */
export interface ErrorContext {
  route?: string;
  method?: string;
  kind?: string;
}

export const scrub = (s: string) =>
  s
    .replace(/[^\s"'<>()]+@[^\s"'<>()]+/g, "[id]") // emails AND UPI IDs (swiggy@icici has no dot)
    .replace(/[A-Za-z0-9_-]{20,}/g, "[token]") // tokens, hashes, base64url blobs
    .replace(/\d{6,}/g, "[num]") // account numbers, refs, phone numbers
    .slice(0, 300);

/** Prisma messages embed query arguments (emails, names, values) — never log them, only the error code. */
function safeMessage(e: Error): string {
  const code = (e as { code?: unknown }).code;
  if (e.name.startsWith("PrismaClient")) {
    const target = (e as { meta?: { target?: unknown } }).meta?.target;
    return `prisma ${typeof code === "string" ? code : e.name}${Array.isArray(target) ? ` on ${target.join(",")}` : ""}`;
  }
  return scrub(e.message);
}

export async function reportError(err: unknown, ctx: ErrorContext = {}): Promise<void> {
  const e = err instanceof Error ? err : new Error(String(err));
  const entry = {
    level: "error",
    at: new Date().toISOString(),
    name: e.name,
    message: safeMessage(e),
    route: ctx.route?.split("?")[0],
    method: ctx.method,
    kind: ctx.kind,
    env: process.env.NODE_ENV,
  };
  console.error(JSON.stringify(entry));
  const hook = process.env.ERROR_WEBHOOK_URL;
  if (!hook) return;
  try {
    await fetch(hook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: `Recall ${entry.env} error: ${entry.name} on ${entry.method ?? ""} ${entry.route ?? "?"} — ${entry.message}` }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    /* alerting must never break the request path */
  }
}
