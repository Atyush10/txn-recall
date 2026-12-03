/**
 * Load test (PRD NFR): 500-row statement upload p95 < 2 s at peak concurrency.
 * Creates N verified @example.com test users, then has them upload a ~500-row CSV with C in flight,
 * and fetch their enriched transactions. Run against a production build:
 *   BASE_URL=http://localhost:3012 tsx --env-file=.env scripts/load-test.ts [users=20] [concurrency=10] [rounds=1]
 */
import { PrismaClient } from "@prisma/client";
import { assertLocalDatabase } from "./_local-only";

assertLocalDatabase("load-test");
import { hash } from "@node-rs/argon2";
import { sampleHdfcCsv } from "../src/lib/sample";

const BASE = process.env.BASE_URL ?? "http://localhost:3012";
const USERS = Number(process.argv[2] ?? 20);
const CONC = Number(process.argv[3] ?? 10);
const ROUNDS = Number(process.argv[4] ?? 1);
const PW = "load test password 123";

function csv500(): string {
  const lines = sampleHdfcCsv().split("\n");
  const header = lines.findIndex((l) => l.startsWith("Date,Narration"));
  const body = lines.slice(header + 1).filter((l) => /^\d\d\/\d\d\/\d\d,/.test(l));
  const rows: string[] = [];
  for (let k = 0; rows.length < 500; k++) for (const l of body) if (rows.length < 500) rows.push(k ? l.replace(/,(\d+)\.(\d\d),/, (_m, a, b) => `,${Number(a) + k}.${b},`) : l);
  return [lines.slice(0, header + 1).join("\n"), ...rows].join("\n");
}

const pct = (xs: number[], p: number) => [...xs].sort((a, b) => a - b)[Math.min(xs.length - 1, Math.ceil((p / 100) * xs.length) - 1)];

async function pool<T>(items: T[], n: number, fn: (t: T) => Promise<void>) {
  const q = [...items];
  await Promise.all(Array.from({ length: n }, async () => { while (q.length) await fn(q.shift()!); }));
}

async function burst(prisma: PrismaClient, passwordHash: string, round: number) {
  await prisma.rateLimit.deleteMany({}); // local-only test tool (guarded): fresh limits per round
  const run = `${Date.now().toString(36)}-${round}`;
  const emails = Array.from({ length: USERS }, (_, i) => `load-${run}-${i}@example.com`);
  await prisma.user.createMany({ data: emails.map((email) => ({ email, passwordHash, emailVerifiedAt: new Date() })) });
  try {
    const cookies = new Map<string, string>();
    for (const email of emails) {
      const r = await fetch(`${BASE}/api/auth/login`, { method: "POST", headers: { "Content-Type": "application/json", Origin: BASE }, body: JSON.stringify({ email, password: PW }) });
      if (!r.ok) throw new Error(`login ${r.status}`);
      cookies.set(email, r.headers.get("set-cookie")!.split(";")[0]);
    }
    const file = csv500();
    const upload: number[] = [], list: number[] = [];
    let errors = 0;
    const t0 = Date.now();
    await pool(emails, CONC, async (email) => {
      const fd = new FormData();
      fd.append("file", new Blob([file], { type: "text/csv" }), "load.csv");
      let s = performance.now();
      const r = await fetch(`${BASE}/api/statements`, { method: "POST", headers: { Origin: BASE, Cookie: cookies.get(email)! }, body: fd });
      upload.push(performance.now() - s);
      if (r.status !== 201) errors++;
      s = performance.now();
      const g = await fetch(`${BASE}/api/transactions`, { headers: { Cookie: cookies.get(email)! } });
      await g.json();
      list.push(performance.now() - s);
      if (!g.ok) errors++;
    });
    const f = (x: number) => `${Math.round(x)} ms`;
    console.log(`round ${round}: rows/file=500 users=${USERS} concurrency=${CONC} wall=${((Date.now() - t0) / 1000).toFixed(1)}s errors=${errors}`);
    console.log(`  upload  p50=${f(pct(upload, 50))} p95=${f(pct(upload, 95))} max=${f(Math.max(...upload))}`);
    console.log(`  list    p50=${f(pct(list, 50))} p95=${f(pct(list, 95))} max=${f(Math.max(...list))}`);
    return { p95: pct(upload, 95), errors };
  } finally {
    await prisma.user.deleteMany({ where: { email: { in: emails } } }); // cascade cleans their data
  }
}

async function main() {
  const prisma = new PrismaClient();
  const passwordHash = await hash(PW, { memoryCost: 19456, timeCost: 2, parallelism: 1, outputLen: 32 });
  const results = [];
  for (let r = 1; r <= ROUNDS; r++) results.push(await burst(prisma, passwordHash, r));
  await prisma.$disconnect();
  // Gate on the MEDIAN round's p95 so one noisy moment on a shared CI machine can't decide the result.
  // Errors in ANY round always fail.
  const median = [...results.map((r) => r.p95)].sort((a, b) => a - b)[Math.floor(results.length / 2)];
  const errors = results.reduce((s, r) => s + r.errors, 0);
  const ok = median < 2000 && !errors;
  console.log(`median upload p95 over ${ROUNDS} round(s): ${Math.round(median)} ms; errors: ${errors}`);
  console.log(ok ? "PASS: upload p95 < 2 s" : "FAIL: upload p95 >= 2 s or errors");
  if (!ok) process.exitCode = 1; // must fail CI, not just print FAIL
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
