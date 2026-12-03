export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

let redirecting = false;

export async function api<T = unknown>(path: string, init?: RequestInit & { json?: unknown }): Promise<T> {
  const { json, ...rest } = init ?? {};
  const res = await fetch(path, {
    credentials: "same-origin",
    ...rest,
    headers: { ...(json !== undefined ? { "Content-Type": "application/json" } : {}), ...(rest.headers ?? {}) },
    body: json !== undefined ? JSON.stringify(json) : rest.body,
  });
  const data = res.headers.get("content-type")?.includes("application/json") ? await res.json() : null;
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !path.startsWith("/api/auth/login") && window.location.pathname !== "/login" && !redirecting) {
      redirecting = true;
      window.location.replace("/login?expired=1");
    }
    throw new ApiError(res.status, (data && typeof data.error === "string" && data.error) || `Request failed (${res.status})`);
  }
  return data as T;
}
