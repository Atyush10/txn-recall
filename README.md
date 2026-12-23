# Recall — know what every bank transaction was for

**The problem.** An Indian bank statement is full of lines like `UPI-q912345678@ybl-YESB0YBLUPI-405934873099-Payment from Ph`. A month later nobody remembers what most of them were, so expense tracking stalls after month one. Recall turns a statement CSV into plain descriptions and categories, says how sure it is and why, and leaves you a short inbox of the lines only you can answer, grouped so that one answer settles many lines.

Product spec: [PRD.md](PRD.md) · Tests: [TESTCASES.md](TESTCASES.md) · Results: [TEST-RESULTS.md](TEST-RESULTS.md) · Security: [SECURITY.md](SECURITY.md) · Incidents: [docs/BREACH-RUNBOOK.md](docs/BREACH-RUNBOOK.md) · Support: [docs/BANK-CSV-GUIDES.md](docs/BANK-CSV-GUIDES.md)

## The 3-minute demo

1. Open the landing page and click **Try with a sample statement**. No sign-up: you get a throwaway account with about 150 fictional transactions for November 2026, run through the real engine (no AI), marked "Sample data", and deleted after 24 hours.
2. **Overview** shows progress as three numbers, by count and by share of money. On the sample month: **Auto-done 74 (78% of money), Tagged by you 0, Needs review 76 (22%)**.
3. **Review** groups the 76 lines into 12 payees, biggest money first, each with count, total and average. Tag the 36-payment tea-stall QR (`q000000101@ybl`) as *Food & Dining* once: all 36 move to *Tagged by you*, and future payments to that QR will follow.
4. Expand any group to tag a single line instead, or open **Transactions** to see every line with its status, reason and the raw narration it came from.

All numbers above were measured on the sample data (23 Dec 2026), not on real users.

## Run locally

```bash
npm install
cp .env.example .env           # then fill the keys (commands below)
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # ENCRYPTION_KEY_V1
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"   # HMAC_KEY
npx prisma db push             # creates prisma/dev.db (SQLite)
npm run dev                    # http://localhost:3012
```

Then click **Try with a sample statement**, or sign up and upload `samples/sbi-oct-2026.csv` and `samples/hdfc-nov-2026.csv` (fictional data; regenerate with `npm run sample`). `npm run metrics` prints the user-testing summary (demo sessions and real uploads kept apart).

Sign-up never reveals whether an email is registered: new and existing addresses get the same "check your email" response, and a new account can only be used after its single-use, expiring confirmation link is opened (checked in `npm run smoke`). This depends on working email, so production refuses to start without `RESEND_API_KEY` and `EMAIL_FROM`. In development, every email (confirmation and password reset) is printed to the server console and appended to `/tmp/recall-outbox.jsonl` (`EMAIL_OUTBOX_FILE`, deliberately outside the project folder so it doesn't trigger dev rebuilds), so you can open the confirmation link from there. To skip email for a quick local test user, run `npx tsx --env-file=.env scripts/create-test-user.ts you@example.com "a long password"` (only works for @example.com addresses).

## Key trade-offs

- **Safe over automatic.** Quick Capture notes match only an exact amount within ±2 days, one line per note. When two payments could fit, the closest is suggested at Medium and waits in Review; it is never completed automatically. Some notes that a looser matcher would have caught will need a click.
- **"Done" is split honestly.** *Auto-done* counts only what the engine is sure of without you; your edits, rules and notes count as *Tagged by you*; AI suggestions stay in *Needs review*. The headline number is lower than one blended "identified" figure would be.
- **Grouped tagging uses rules.** Tagging a group with a specific payee creates a rule, so past and future lines follow; manual edits on single lines always win over rules. Lines with no stable payee get a one-off label instead.
- **Server-side processing.** Statements are parsed on the server and stored with narrations encrypted, which enables rules across months and deletion on request, at the cost of holding bank data. Raw files and account numbers are never stored; AI is opt-in per user and never runs on the demo.
- **Email is a hard dependency** of sign-up (see above) rather than a "already registered" message that would leak which emails have accounts.
- **Focus.** Budgets are built but hidden unless `NEXT_PUBLIC_FEATURE_BUDGETS=true`. Month-over-month charts and reminder emails are not built.
- **Measurement without personal data.** Per upload only counts and inbox timestamps are stored, with no link to the user, so they survive account deletion but can't be traced back.

## Known limits

- CSV only (HDFC, SBI, ICICI, Axis, Kotak and a generic layout); no PDF, no credit cards, no live bank connection (Account Aggregator is v2 and needs a regulated partner; see PRD §13.1).
- Small anonymous QR payments are often unknowable from the statement: on the sample month half the lines (76 of 150, 22% of money) still need you.
- Without `TRUSTED_PROXY_HOPS` (or Vercel), every visitor shares one rate-limit bucket, so only 5 sample demos per hour can start across the whole site.
- Inbox timing is attributed to the user's latest upload.
- No user-testing data yet: every number in this README comes from sample data.
- The landing page's product screenshot predates the Auto-done / Tagged / Needs review labels.
- A manual screen-reader pass is still to do (automated accessibility checks pass).

## Tests

| Command | What it runs |
|---|---|
| `npm test` | 372 unit tests (parser, decoder, merchant matcher, enrichment, insights, masking, encryption/AAD, log scrubbing) |
| `npx vitest run --coverage` | Same, with coverage (engine about 99.9% lines) |
| `npm run smoke` | 68 end-to-end API checks against a running **dev** server: auth, email verification, pre-hijack defence, CSRF, upload and dedupe, rules, notes, user isolation, encryption at rest, rate limits, erasure, the sample demo (isolation, no AI, 24 h deletion) and measurement |
| `SMOKE_MODE=prod npm run smoke` | Same suite against a **production** build (email-link checks are skipped: they need the dev outbox) |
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
src/components/**           Overview · Review (grouped by payee) · Transactions · Capture · Upload · Settings
src/server/statements.ts    one import path for uploads and the sample demo
src/server/metrics.ts       per-upload counts for user testing (no personal data)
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
   - `npm run purge` daily: expired sessions and tokens, sign-ups never confirmed within 7 days, and sample-demo accounts older than 24 hours.
   - `npm run backup` daily: portable encrypted backup. Keep your provider's snapshots or PITR as well.
8. **AI (optional).** Set `ANTHROPIC_API_KEY`. Users still have to opt in, per user.
9. **Incident switch.** `SIGNUPS_DISABLED=true` pauses new sign-ups. See [docs/BREACH-RUNBOOK.md](docs/BREACH-RUNBOOK.md).

**Key rotation:** add `ENCRYPTION_KEY_V2`, set `ENCRYPTION_KEY_CURRENT=v2`, run `npm run reencrypt` (idempotent, and safe to re-run), then retire v1.

**Restore:** run `npm run migrate:pg` against an empty database, then `npm run restore -- <backup.jsonl.gz>`. It refuses non-empty targets and verifies row counts and that every encrypted field decrypts.
