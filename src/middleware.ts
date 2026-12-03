import { NextResponse, type NextRequest } from "next/server";

/**
 * Per-request nonce CSP. Next.js reads the CSP request header and stamps the nonce on its own
 * scripts; 'strict-dynamic' lets those scripts load chunks. No 'unsafe-inline' for scripts.
 * Styles keep 'unsafe-inline' (React style attributes); CSS can't execute script.
 */
export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const dev = process.env.NODE_ENV !== "production";
  const csp = [
    "default-src 'self'",
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    "font-src 'self'",
    `connect-src 'self'${dev ? " ws:" : ""}`,
    "frame-ancestors 'none'",
    "form-action 'self'",
    "base-uri 'self'",
    "object-src 'none'",
    ...(dev ? [] : ["upgrade-insecure-requests"]),
  ].join("; ");

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set("x-nonce", nonce);
  requestHeaders.set("Content-Security-Policy", csp);
  const res = NextResponse.next({ request: { headers: requestHeaders } });
  res.headers.set("Content-Security-Policy", csp);
  // Pages that render personal data or carry one-time tokens must never be cached by browsers or proxies
  if (/^\/(app|verify|reset)(\/|$)/.test(request.nextUrl.pathname)) res.headers.set("Cache-Control", "no-store, max-age=0");
  return res;
}

export const config = {
  // Every HTML response gets the nonce CSP — including router prefetches.
  matcher: ["/((?!api|_next/static|_next/image|favicon.ico).*)"],
};
