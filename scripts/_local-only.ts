/** Test/CI scripts call this first: they must never run against a production database. */
export function assertLocalDatabase(script: string): void {
  const url = process.env.DATABASE_URL ?? "";
  const local = url.startsWith("file:") || /@(localhost|127\.0\.0\.1)(:\d+)?\//.test(url);
  if (process.env.NODE_ENV === "production" || !local) {
    console.error(`Refusing to run ${script}: it's a test tool and DATABASE_URL is not a local database.`);
    process.exit(2);
  }
}
