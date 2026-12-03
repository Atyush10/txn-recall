/**
 * Startup configuration check. In production, any problem is fatal: a server that refuses to start
 * is safer than one running with a missing key, a dev-only setting, or an unencrypted DB connection.
 * In development, problems are printed as warnings.
 */
const b64len = (v?: string) => {
  try {
    return v ? Buffer.from(v, "base64").length : 0;
  } catch {
    return 0;
  }
};

export function checkEnv(env: NodeJS.ProcessEnv = process.env): string[] {
  const problems: string[] = [];
  const prod = env.NODE_ENV === "production";
  const current = env.ENCRYPTION_KEY_CURRENT || "v1";

  if (!/^v\d{1,3}$/.test(current)) problems.push("ENCRYPTION_KEY_CURRENT must look like v1, v2, …");
  const encKey = env[`ENCRYPTION_KEY_${current.toUpperCase()}`];
  if (b64len(encKey) !== 32) problems.push(`ENCRYPTION_KEY_${current.toUpperCase()} must be 32 random bytes, base64-encoded`);
  if (b64len(env.HMAC_KEY) < 32) problems.push("HMAC_KEY must be at least 32 random bytes, base64-encoded");
  if (encKey && encKey === env.HMAC_KEY) problems.push("HMAC_KEY must be different from the encryption key");
  // Real random 32-byte keys have ~30 distinct byte values; placeholders like "aaaa…" or "0123…" have very few
  const distinct = (v?: string) => new Set(Buffer.from(v ?? "", "base64")).size;
  if (encKey && distinct(encKey) < 12) problems.push("Encryption key looks like a placeholder (not random) — generate one with crypto.randomBytes(32)");
  if (env.HMAC_KEY && distinct(env.HMAC_KEY) < 12) problems.push("HMAC_KEY looks like a placeholder (not random)");

  const db = env.DATABASE_URL ?? "";
  if (!db) problems.push("DATABASE_URL is required");

  if (prod) {
    if (!/^postgres(ql)?:\/\//.test(db)) problems.push("Production must use Postgres (DATABASE_URL=postgresql://…)");
    const local = /@(localhost|127\.0\.0\.1)[:/]/.test(db);
    if (/^postgres/.test(db) && !local && !/[?&]sslmode=(require|verify-ca|verify-full)/.test(db))
      problems.push("DATABASE_URL must use TLS in production (add ?sslmode=require or verify-full)");
    if (!env.APP_URL?.startsWith("https://")) problems.push("APP_URL must be the https:// address users visit (emails link to it)");
    if (!env.RESEND_API_KEY) problems.push("RESEND_API_KEY is required (sign-up confirmation and password reset emails)");
    if (!env.EMAIL_FROM) problems.push("EMAIL_FROM is required");
    if (env.EMAIL_OUTBOX_FILE) problems.push("EMAIL_OUTBOX_FILE is a dev/test setting and must not be set in production");
    if (!env.GRIEVANCE_OFFICER_EMAIL) problems.push("GRIEVANCE_OFFICER_EMAIL is required (DPDP: grievance contact)");
    if (env.CI_ENCRYPTION_KEY_V1 || encKey === "MDEyMzQ1Njc4OWFiY2RlZjAxMjM0NTY3ODlhYmNkZWY=")
      problems.push("The public CI test key is being used in production — generate a real key");
  }
  return problems;
}

export function assertEnv(): void {
  const problems = checkEnv();
  if (!problems.length) return;
  const msg = `Configuration problems:\n - ${problems.join("\n - ")}`;
  // Local production-build testing (CI / this machine) only: allowed when BOTH the app URL and the database are local.
  const localOnly =
    process.env.RECALL_LOCAL_PROD_TEST === "1" &&
    /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\/?$/.test(process.env.APP_URL ?? "") &&
    /^(file:|postgres(ql)?:\/\/[^@]*@(localhost|127\.0\.0\.1)[:/])/.test(process.env.DATABASE_URL ?? "");
  if (process.env.NODE_ENV === "production" && !localOnly) throw new Error(msg);
  console.warn(`[env] ${msg}`);
}
