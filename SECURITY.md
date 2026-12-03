# Security record: Recall v1

**Last full verification:** 2 Dec 2026, on a production build (`next build && next start`).

**Reviews:**
- Two independent ECC `security-reviewer` passes, each with read-only code review plus live attacks on localhost.
- An owner-requested hardening checklist (below).

**Result:**
- No open critical, high or medium findings.
- 0 known dependency vulnerabilities.
- No secrets outside `.env`.
- No exposed files.

> No review can prove software has *no* vulnerabilities. What this record shows is that every item below was checked with evidence (tests, live attack attempts, scanners), and that each one is re-checked automatically in CI. Before public launch, an **external penetration test** by people who didn't build the app is still required (§4).

## 1. Owner's checklist: status and evidence

| # | Item | Status | How it's done | How it's verified |
|---|---|---|---|---|
| 1 | Hide API keys | ✅ | All secrets live only in `.env` (mode 600, git-ignored). There are no `NEXT_PUBLIC_` variables, so nothing is inlined into browser JavaScript. Production keys go in a secret manager. | `scripts/secret-scan.mjs` checks 9 key formats plus the literal `.env` values across source **and the built client bundle**: none found. Runs in CI. |
| 2 | Check environment variables | ✅ | `src/server/env.ts` runs at startup. In production it **exits** if keys are missing, malformed or placeholder-like, the DB isn't Postgres with TLS, `APP_URL` isn't https, email isn't configured, or a dev-only setting is present. | 11 unit tests. A live start with an unsafe config exits with code 1 and lists each problem. |
| 3 | Protect admin routes | ✅ n/a | The app has **no admin routes or admin role**. Every data route requires a signed-in, email-verified user. Ops tasks are CLI scripts that need DB access; the test-only ones refuse to run against non-local databases. | Route inventory. `test-db` pointed at a remote URL exits 2. |
| 4 | Proper authentication | ✅ | Email verification bound to the chosen password (prevents pre-hijacking). Argon2id. 256-bit session tokens, stored hashed. HttpOnly, Secure, `__Host-` cookie. 12 h idle / 7 d absolute expiry. Sessions rotated on login and revoked on password change or reset. Atomic single-use reset and verify links. | E2E checks E-02 to E-02e (including the pre-hijack attack and the sign-up-flood attack), plus both security reviews. |
| 5 | Users only access their own data | ✅ | Every query filters by `userId` (no exceptions in 20 route files). Encrypted values are bound to `userId+column` (AES-GCM AAD), so even a DB-level swap fails to decrypt. | User B gets 404 or 0 rows on user A's list, edit, delete and bulk-edit. A unit test shows a moved ciphertext fails. |
| 6 | Sanitize forms | ✅ | zod validation on every input (types, lengths, enums, real dates, control characters rejected). Body size capped by a streaming byte counter. CSV cells and narrations length-capped. Export neutralises spreadsheet formulas. | E2E: invalid note → 400, 30 Feb → 400, weak password → 400. Unit tests for caps and formula escaping. |
| 7 | XSS protection | ✅ | React escapes all output. **No** `dangerouslySetInnerHTML`, `innerHTML` or `eval`. Strict CSP with a per-request nonce and `strict-dynamic` (no `unsafe-inline` scripts), on every HTML response including prefetches. `frame-ancestors 'none'`. | A grep for dangerous sinks returns 0. Live: every `<script>` has the nonce, there are 0 CSP violations, and React works under the policy. |
| 8 | Rate limiting | ✅ | Database-backed limits on signup, login, forgot, reset, verify, resend, upload, notes, AI and account deletion. Failed logins are charged *before* the password check (parallel-safe) and cleared on success. Client IP comes only from trusted proxy hops. Per-recipient email cap of 10 a day. | Live: a burst of 20 parallel wrong passwords gets exactly 5 tries. A spoofed `X-Forwarded-For` is still limited. |
| 9 | Core settings | ✅ | `poweredByHeader: false`, `reactStrictMode`, no browser source maps, Prisma logs errors only, dev-only behaviour gated on `NODE_ENV === "development"/"test"`. | Built bundle has 0 `.map` files. No `X-Powered-By` header. |
| 10 | Security headers | ✅ | CSP (nonce), HSTS (2 years, preload), X-Frame-Options DENY, nosniff, Referrer-Policy, Permissions-Policy, COOP, CORP, X-Permitted-Cross-Domain-Policies, X-DNS-Prefetch-Control, Origin-Agent-Cluster. `no-store` on pages that show data. APIs get `default-src 'none'`. | `curl -I` on the production build shows all of them. |
| 11 | Debug mode off | ✅ | Production never returns stack traces (generic 500 message). Errors are logged as one scrubbed JSON line. The dev email outbox and console printing only run in development. | Production E2E. Unit tests prove emails, UPI IDs, tokens and Prisma query values never reach logs. |
| 12 | Update dependencies | ✅ | React 19.3.1, vitest 5.1.2, @types/node 24. Patched `postcss`, `effect` and `deepmerge-ts` via overrides. Prisma CLI moved to dev dependencies. Next 16 and Prisma 7 (major upgrades) are deliberately **not** applied: no security need, and they need a planned migration. | `npm audit` (all deps, dev included): **0 vulnerabilities**. Runs in CI. |
| 13 | Remove what's not needed | ✅ | Unused template files removed from `public/`. `depcheck` finds no unused dependencies. Test-only scripts are guarded. | `depcheck`: no issues. `public/` is empty. |
| 14 | Check for exposed files | ✅ | Only `public/` (empty) and built assets are served. | `scripts/exposure-probe.sh`: `.env`, `.git`, the database, source, backups, samples, docs, coverage and 5 path-traversal variants all return 404. Runs in CI. |
| 15 | Secure the database | ✅ | Production requires Postgres with TLS (checked at startup). Narrations, notes, rules and descriptions are AES-256-GCM encrypted, user-bound, with strict 16-byte tags. Account numbers masked before storage. Local SQLite file is mode 600 with WAL. Backups are encrypted and authenticated with a separate `BACKUP_KEY`, and exclude sessions and tokens. | E2E: 0 plaintext narrations. Restore verified (2,232 fields decrypt). A tampered backup is rejected with 0 rows written. |
| 16 | Hash passwords properly | ✅ | Argon2id, m=19 MiB, t=2 (OWASP 2024 baseline). Dummy hash so login timing doesn't reveal accounts. Common-password list, minimum 10 characters. | Unit and E2E tests. Reviewed twice. |
| 17 | Git history for leaked secrets | ✅ n/a | `~/txn-recall` and your other local projects are **not Git repositories**, so there's no history. GitHub user `Atyush10` has **0 public repos**. Private repos weren't visible without your sign-in. | Checked 2 Dec 2026. Before the first commit, `.gitignore` already covers `.env`, the DB, backups, tmp and coverage. CI runs the secret scan on every push. |
| 18 | Full security audit | ✅ | Two ECC security-review passes (findings below), plus this checklist. | 0 open critical, high or medium findings. |

## 2. Findings from the two review passes

| Pass | ID | Severity | Finding | Status |
|---|---|---|---|---|
| 1 | H1 | HIGH | Rate limits bypassed by spoofing `X-Forwarded-For` | Fixed: trusted-hop IP, fail-closed bucket |
| 1 | H2 | HIGH | 1 MB narration slowed the whole account | Fixed: cell, narration and per-user caps |
| 1 | M3 | MED | Sign-up revealed registered emails | Fixed: email verification with an identical 202 response |
| 1 | M4 | MED | Long and grouped digit runs not masked | Fixed and tested |
| 1 | M5/M6 | MED | Forgot-password timing; victim lockout | Fixed |
| 1 | M7 | MED | zod advisory | Fixed (zod 4) |
| 1 | L8–L12 | LOW | Body cap trusted Content-Length; 32-bit dedupe; reset race; no purge; Postgres rate-limit race | Fixed |
| 1 | L13 | LOW | CSP `unsafe-inline`; no AAD | Fixed: nonce CSP, AAD binding |
| 2 | M1 | MED | A third party could block a victim's sign-up for 24 h | Fixed: oldest link rotates out (max 3 live); daily mail cap. E2E "signup flood can't block the real owner" passes |
| 2 | M2 | MED | One client could exhaust global login/signup buckets | Fixed: per-IP checked before global is charged |
| 2 | M3 | MED | Parallel login burst got about 13 guesses instead of 5 | Fixed: charge before verify. Live burst gets exactly 5 |
| 2 | M4 | MED | Backups revived revoked sessions; backup file not authenticated | Fixed: sessions and tokens excluded and refused; AES-GCM file encryption; snapshot dump |
| 2 | M5 | MED | Error logs could carry UPI IDs and Prisma query values | Fixed: Prisma messages never logged (code only); better scrubbing; tested |
| 2 | L1 | LOW | Truncated GCM tags accepted | Fixed: 16-byte tag and 12-byte IV enforced; tested |
| 2 | L2 | LOW | Runtime accepted legacy unbound ciphertext | Fixed: legacy only readable by `npm run reencrypt` |
| 2 | L3 | LOW | Prefetch responses lacked the CSP | Fixed: CSP on every HTML response |
| 2 | L4 | LOW | `/verify` didn't refuse already-verified accounts; attempts not atomic | Fixed |
| 2 | L5 | LOW | Login didn't drop the previous session | Fixed |
| 2 | L6/L7 | LOW | `APP_URL` fallback; mailer dev gate fail-open | Fixed: startup check; gate on development/test only |
| 2 | L8 | LOW | Background email work could be frozen on serverless; double sign-up race | Fixed: `after()`; user upsert |
| 2 | L9 | LOW | Pre-existing SQLite users with no verified date | Backfilled locally. Postgres starts from a clean migration |
| 2 | L10 | LOW | Test scripts had no production guard | Fixed: refuse non-local databases |
| 2 | L11 | INFO | `/api/health` is unauthenticated | Accepted: returns only ok/down and latency |

**Also found during verification and fixed:**
- **Restore wrote children before parents.** It failed at real scale, above 500 rows. Now writes in foreign-key order; verified with 2,184 transactions.
- **Dev-server 500s and a crash under test.** Cause: the dev email outbox sat inside the watched project folder, so every email triggered a rebuild. Moved outside the project and the watcher now ignores runtime data. Result: 3 consecutive runs, 0 rebuilds, 0 errors.
- **Orphaned rows in the local dev DB.** These came from test accounts deleted directly with the `sqlite3` tool, which doesn't enforce foreign keys. The app's own deletion was proven complete: a user with 300+ rows had **0 rows left** in every table. E2E now checks this on every run.

## 3. Accepted risks (documented decisions)

- **Same-user, same-column ciphertext swaps.** The AAD binds user and column but not row. Exploiting this needs database write access and only shuffles the attacker's own target user's values. Adding the row id is a possible v1.1 change with re-encryption.
- **Sign-up per-email limit (5/hour).** Someone can make the owner wait up to an hour. They can no longer block the owner for 24 hours (M1 fixed).
- **Styles allow `'unsafe-inline'`.** Needed for React style attributes. CSS can't run script.

## 4. Before public launch (needs you or a third party)

- [ ] **External penetration test** of auth, upload, export and verification (not by the people who built it).
- [ ] Production secrets in a secret manager, with backed-up copies of `ENCRYPTION_KEY_V1`, `HMAC_KEY` and `BACKUP_KEY` (stored separately).
- [ ] Postgres with TLS; `npm run migrate:pg`; nightly `npm run backup` and `npm run purge`; one restore drill on production-like data.
- [ ] Email provider (Resend) with SPF and DKIM on your domain.
- [ ] `ERROR_WEBHOOK_URL` and an uptime monitor on `/api/health`.
- [ ] Grievance officer appointed; terms and privacy text reviewed by counsel (both marked draft).
- [ ] Push to a **private** GitHub repo so CI runs (`.github/workflows/ci.yml`).
