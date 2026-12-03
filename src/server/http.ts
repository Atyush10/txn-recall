import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError, type ZodType } from "zod";
import { Prisma } from "@prisma/client";
import { reportError } from "./observability";
import { currentUser, type SessionUser } from "./session";
import { rateLimit } from "./ratelimit";

export class HttpError extends Error {
  constructor(public status: number, message: string, public extra?: Record<string, unknown>) {
    super(message);
  }
}

export const json = (data: unknown, init?: ResponseInit) => NextResponse.json(data, init);

/** CSRF defence for cookie-authenticated mutations: Origin (or Referer) must match this site. */
function assertSameOrigin(req: NextRequest) {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return;
  let origin = req.headers.get("origin");
  if (!origin) {
    try {
      origin = new URL(req.headers.get("referer") ?? "").origin;
    } catch {
      origin = null;
    }
  }
  const host = req.headers.get("x-forwarded-host") ?? req.headers.get("host");
  const allowed = new Set<string>();
  if (process.env.APP_URL) allowed.add(new URL(process.env.APP_URL).origin);
  if (host) {
    allowed.add(`https://${host}`);
    if (process.env.NODE_ENV !== "production") allowed.add(`http://${host}`);
  }
  if (!origin || !allowed.has(origin)) throw new HttpError(403, "Cross-site request blocked");
}

/**
 * Client IP for rate limiting. Never trusts the client-controlled left-most X-Forwarded-For value.
 * - TRUSTED_PROXY_HOPS=n: take the n-th address from the right of X-Forwarded-For (appended by your proxies).
 * - On Vercel, x-vercel-forwarded-for is set by the platform.
 * - Otherwise everything shares one "untrusted" bucket (fail closed), and global per-route caps still apply.
 */
export function clientIp(req: NextRequest): string {
  if (process.env.VERCEL) {
    const v = req.headers.get("x-vercel-forwarded-for");
    if (v) return v.split(",")[0].trim();
  }
  const hops = Number(process.env.TRUSTED_PROXY_HOPS ?? 0);
  if (hops > 0) {
    const ips = (req.headers.get("x-forwarded-for") ?? "").split(",").map((s) => s.trim()).filter(Boolean);
    const ip = ips[ips.length - hops];
    if (ip) return ip;
  }
  return "untrusted";
}

/** Reads a request body with a hard byte cap, independent of Content-Length (handles chunked bodies). */
export async function readBody(req: NextRequest, maxBytes: number): Promise<Uint8Array> {
  const declared = Number(req.headers.get("content-length") ?? 0);
  if (declared > maxBytes) throw new HttpError(413, "Request too large");
  if (!req.body) return new Uint8Array();
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      throw new HttpError(413, "Request too large");
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

export async function limit(key: string, max: number, windowSec: number) {
  const r = await rateLimit(key, max, windowSec);
  if (!r.ok) throw new HttpError(429, "Too many requests. Please wait and try again.", { retryAfter: r.retryAfter });
}

export async function parseJson<T>(req: NextRequest, schema: ZodType<T>): Promise<T> {
  const raw = await readBody(req, 64 * 1024);
  let body: unknown;
  try {
    body = JSON.parse(new TextDecoder().decode(raw));
  } catch {
    throw new HttpError(400, "Invalid JSON body");
  }
  return schema.parse(body);
}

type Ctx<P> = { params: Promise<P> };

function handleError(e: unknown) {
  if (e instanceof HttpError) {
    const res = json({ error: e.message, ...e.extra }, { status: e.status });
    if (e.status === 429 && e.extra?.retryAfter) res.headers.set("Retry-After", String(e.extra.retryAfter));
    return res;
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return json({ error: "That change conflicted with another one in progress. Please try again." }, { status: 409 });
    if (e.code === "P2025") return json({ error: "Not found" }, { status: 404 });
  }
  if (e instanceof ZodError) return json({ error: e.issues[0]?.message ?? "Invalid input", issues: e.issues.map((i) => ({ path: i.path.join("."), message: i.message })) }, { status: 400 });
  void reportError(e, { kind: "api" });
  return json({ error: "Something went wrong" }, { status: 500 });
}

/** Public endpoint wrapper (auth pages): CSRF + error mapping. */
export function publicRoute<P = Record<string, string>>(fn: (req: NextRequest, ctx: Ctx<P>) => Promise<Response>) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      assertSameOrigin(req);
      return await fn(req, ctx);
    } catch (e) {
      return handleError(e);
    }
  };
}

/** Authenticated endpoint wrapper: CSRF + session + error mapping. Handlers must scope every query by user.id. */
export function userRoute<P = Record<string, string>>(fn: (req: NextRequest, user: SessionUser, ctx: Ctx<P>) => Promise<Response>) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      assertSameOrigin(req);
      const user = await currentUser();
      if (!user) throw new HttpError(401, "Please sign in");
      const res = await fn(req, user, ctx);
      res.headers.set("Cache-Control", "no-store");
      return res;
    } catch (e) {
      return handleError(e);
    }
  };
}
