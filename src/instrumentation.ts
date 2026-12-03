import type { Instrumentation } from "next";

/** Runs once when the server starts: refuse to boot with unsafe configuration (see src/server/env.ts). */
export async function register() {
  if (process.env.NEXT_RUNTIME === "nodejs") {
    const { assertEnv } = await import("./server/env");
    try {
      assertEnv();
    } catch (e) {
      console.error(`[startup] refusing to start — ${e instanceof Error ? e.message : e}`);
      process.exit(1); // exit instead of serving 500s, so the platform/health checks see it as down
    }
  }
}

/** Next.js calls this for every uncaught server error (pages, route handlers, middleware). */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const { reportError } = await import("./server/observability");
  await reportError(err, { route: request.path, method: request.method, kind: context.routeType });
};
