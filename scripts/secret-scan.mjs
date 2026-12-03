// Secret scanner: (1) known key formats anywhere in the project, (2) the literal values from .env
// anywhere outside .env — especially the client bundle (.next/static) that browsers download.
// Exit code 1 if anything is found. Prints only file:line and the pattern name, never the secret itself.
import { readFileSync, readdirSync, statSync, existsSync } from "node:fs";
import { join, relative } from "node:path";

const ROOT = process.cwd();
const SKIP_DIRS = new Set(["node_modules", ".git", "coverage", "tmp", "backups"]);
const SKIP_FILES = new Set([".env", "package-lock.json"]);
const PATTERNS = [
  ["Anthropic API key", /sk-ant-[A-Za-z0-9_-]{20,}/],
  ["OpenAI-style key", /\bsk-(?:proj-)?[A-Za-z0-9]{32,}/],
  ["AWS access key", /\bAKIA[0-9A-Z]{16}\b/],
  ["GitHub token", /\b(?:ghp|gho|ghu|ghs|ghr)_[A-Za-z0-9]{36,}\b|github_pat_[A-Za-z0-9_]{50,}/],
  ["Slack token", /\bxox[abprs]-[A-Za-z0-9-]{10,}/],
  ["Resend API key", /\bre_[A-Za-z0-9]{20,}_[A-Za-z0-9]{10,}/],
  ["Stripe key", /\b(?:sk|rk)_live_[A-Za-z0-9]{20,}/],
  ["Private key", /-----BEGIN (?:RSA |EC |OPENSSH |PGP )?PRIVATE KEY-----/],
  ["Postgres URL with password", /postgres(?:ql)?:\/\/[^:\s/]+:(?!postgres@)[^@\s]{6,}@(?!localhost|127\.0\.0\.1)/],
];

const envSecrets = [];
if (existsSync(join(ROOT, ".env"))) {
  for (const line of readFileSync(join(ROOT, ".env"), "utf8").split("\n")) {
    const m = line.match(/^\s*([A-Z0-9_]+)\s*=\s*"?([^"#\n]*)"?/);
    // Only secret-type variables (keys, tokens, passwords, webhooks); paths and URLs without credentials aren't secrets
    if (m && /KEY|SECRET|TOKEN|PASSWORD|WEBHOOK|DSN/.test(m[1]) && m[2].trim().length >= 16) envSecrets.push([m[1], m[2].trim()]);
  }
}

const findings = [];
function walk(dir) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (!SKIP_DIRS.has(name) && !(name === "cache" && dir.endsWith(".next"))) walk(p);
      continue;
    }
    if (SKIP_FILES.has(name) || st.size > 5_000_000 || /\.(png|jpg|ico|db|db-wal|db-shm|gz|woff2?)$/.test(name)) continue;
    const text = readFileSync(p, "utf8");
    const rel = relative(ROOT, p);
    const lines = text.split("\n");
    lines.forEach((l, i) => {
      for (const [label, re] of PATTERNS) if (re.test(l)) findings.push(`${rel}:${i + 1}  ${label}`);
    });
    for (const [k, v] of envSecrets) if (text.includes(v)) findings.push(`${rel}  contains the value of ${k} from .env${rel.startsWith(".next/static") ? "  <-- SHIPPED TO BROWSERS" : ""}`);
  }
}
walk(ROOT);

console.log(`scanned project (env secrets checked: ${envSecrets.map(([k]) => k).join(", ") || "none"})`);
if (findings.length) {
  console.log(findings.join("\n"));
  process.exit(1);
}
console.log("no secrets found outside .env");
