# Recall — know what every bank transaction was for

Turns Indian bank statement CSVs into plain-English, categorised transactions. Decodes UPI narrations and merchant IDs, learns from a single tag per payee, matches notes captured at payment time, and shows budgets, recurring payments and small-payment leakage.

Product spec: [PRD.md](PRD.md) · Tests: [TESTCASES.md](TESTCASES.md) · Results: [TEST-RESULTS.md](TEST-RESULTS.md) · Security: [SECURITY.md](SECURITY.md) · Incidents: [docs/BREACH-RUNBOOK.md](docs/BREACH-RUNBOOK.md) · Support: [docs/BANK-CSV-GUIDES.md](docs/BANK-CSV-GUIDES.md)

## Run locally

```bash
npm install
cp .env.example .env           # then fill the keys (commands below)
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # ENCRYPTION_KEY_V1
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # HMAC_KEY
npx prisma db push             # creates prisma/dev.db (SQLite)
npm run dev                    # http://localhost:3012
```

Sample statements (fictional data) are in `samples/`. Sign up, open **Upload** and drop `samples/sbi-oct-2026.csv` and `samples/hdfc-nov-2026.csv`. Regenerate them with `npm run sample`.

Sign-up never reveals whether an email is registered: new and existing addresses get the same "check your email" response, and a new account can only be used after its single-use, expiring confirmation link is opened (checked in `npm run smoke`). This depends on working email, so production refuses to start without `RESEND_API_KEY` and `EMAIL_FROM`. Sign-up requires email confirmation. In development, every email (confirmation and password reset) is printed to the server console and appended to `/tmp/recall-outbox.jsonl` (`EMAIL_OUTBOX_FILE`, deliberately outside the project folder so it doesn't trigger dev rebuilds), so you can open the confirmation link from there. To skip email for a quick local test user, run `npx tsx --env-file=.env scripts/create-test-user.ts you@example.com "a long password"` (only works for @example.com addresses).

## Tests

| Command | What it runs |
|---|---|
| `npm test` | 336 unit tests (parser, decoder, merchant matcher, enrichment, insights, masking, encryption/AAD, log scrubbing) |
| `npx vitest run --coverage` | Same, with coverage (engine about 99.9% lines) |
| `npm run smoke` | 48 end-to-end API checks against a running **dev** server: auth, email verification, pre-hijack defence, CSRF, upload and dedupe, rules, notes, user isolation, encryption at rest, rate limits, erasure |
| `SMOKE_MODE=prod npm run smoke` | Same suite against a **production** build (43 checks; email-link checks need the dev outbox) |
| `npm run loadtest -- 25 25` | 25 users uploading 500-row statements at once; fails if p95 is 2 s or more |
| `.github/workflows/ci.yml` | All of the above on every push, including against real Postgres 16, plus a migration-drift check, `npm audit`, and a backup → restore → verify run |

## Architecture

```
src/lib/parse.ts            CSV → raw transactions (HDFC, SBI, ICICI, Axis, Kotak, generic)
src/lib/engine/decode.ts    narration → rail, payee, UPI ID (VPA), bank, note
src/lib/engine/merchants.ts ~170 Indian merchants, QR-aggregator patterns, business and note hints
src/lib/engine/enrich.ts    precedence: your edit > Quick Capture note > rule > AI (Low only) > automatic
src/lib/engine/insights.ts  summaries (integer paise), categories, recurring, leakage, memory joggers
src/server/*                auth (argon2id, DB sessions), AES-256-GCM fields, HMAC blind index, rate limits, masking, AI
src/app/api/**              route handlers (zod-validated, every query scoped by userId)
src/components/**           Overview · Review · Transactions · Capture · Upload · Settings
```

Enrichment runs at read time from the stored raw lines, so new rules apply to past transactions immediately. User edits always win.

## Deploying to production

1. **Database (Postgres).** `prisma/schema.prisma` (SQLite) is the single source of truth. `npm run db:pg-schema` generates `prisma/postgres/schema.prisma`, and migrations live in `prisma/postgres/migrations`. In production:
   ```bash
   npm run migrate:pg   # prisma migrate deploy against DATABASE_URL (postgresql://…)
   npm run build:pg     # generates the Postgres client and builds
   npm start
   ```
   Money columns are `BigInt` paise. Size the connection pool for the peak (25 simultaneous uploads per instance) by adding `?connection_limit=25&pool_timeout=20` to `DATABASE_URL`. Prisma's default is only (CPU cores × 2 + 1), and your database must allow (instances × 25) connections, or put PgBouncer in front.
2. **Secrets.** Put `ENCRYPTION_KEY_V1`, `ENCRYPTION_KEY_CURRENT=v1` and `HMAC_KEY` (32 bytes each, base64) in a secret manager and back them up. Losing them makes every encrypted field unreadable.
3. **Proxy.** Set `TRUSTED_PROXY_HOPS` to the number of proxies that append to `X-Forwarded-For`. On Vercel, the platform header is used automatically. If this isn't set, every client shares one rate-limit bucket. That fails safe, but it's strict.
4. **Email (required: sign-up confirmation and password reset).** Set `RESEND_API_KEY` and `EMAIL_FROM`, and add the provider's SPF/DKIM records to your domain's DNS.
5. **Contact (DPDP).** Set `GRIEVANCE_OFFICER_NAME`, `GRIEVANCE_OFFICER_EMAIL` and `SUPPORT_EMAIL`. They're shown on `/contact`.
6. **Monitoring.** Point an uptime monitor at `GET /api/health` (it checks the database and reveals no data). Optionally set `ERROR_WEBHOOK_URL` (Slack, Teams or PagerDuty JSON webhook) for server-error alerts. Errors are logged as one JSON line each to stdout, with emails, UPI IDs and long numbers scrubbed.
7. **Scheduled jobs.**
   - `npm run purge` daily: expired sessions and tokens, plus sign-ups never confirmed within 7 days.
   - `npm run backup` daily: portable encrypted backup. Keep your provider's snapshots or PITR as well.
8. **AI (optional).** Set `ANTHROPIC_API_KEY`. Users still have to opt in, per user.
9. **Incident switch.** `SIGNUPS_DISABLED=true` pauses new sign-ups. See [docs/BREACH-RUNBOOK.md](docs/BREACH-RUNBOOK.md).

**Key rotation:** add `ENCRYPTION_KEY_V2`, set `ENCRYPTION_KEY_CURRENT=v2`, run `npm run reencrypt` (idempotent, and safe to re-run), then retire v1.

**Restore:** run `npm run migrate:pg` against an empty database, then `npm run restore -- <backup.jsonl.gz>`. It refuses non-empty targets and verifies row counts and that every encrypted field decrypts.
