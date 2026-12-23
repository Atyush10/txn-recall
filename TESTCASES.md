# Test cases: Recall v1

Three layers. Each case shows the PRD story it covers and where it's automated.

| Layer | Where | How to run |
|---|---|---|
| Unit (engine, masking, crypto, logging) | `src/**/__tests__/*.test.ts` (10 files, 336 tests) | `npm test` |
| API end-to-end, dev | `scripts/api-smoke.sh` (48 checks) | `npm run dev`, then `npm run smoke` |
| API end-to-end, production build | Same script (43 checks) | `npm run build && npm start`, then `SMOKE_MODE=prod npm run smoke` |
| Postgres | Same script on Postgres | CI job `e2e-postgres` (locally: `node scripts/pg-local.mjs`) |
| Load | `scripts/load-test.ts` | `npm run loadtest -- 25 25` |
| Backup / restore | `scripts/backup.ts`, `scripts/restore.ts` | CI job `e2e-postgres`, last step |
| Accessibility | Lighthouse (mobile) on every page and app screen | Chrome DevTools |
| Browser walkthrough | Manual or DevTools (steps below) | `npm run dev`, open http://localhost:3012 |

## Unit: engine

| ID | Area | Case | Story |
|---|---|---|---|
| U-01 | CSV | Quotes, escaped quotes, CRLF, BOM, preamble, footer and blank lines | US1 |
| U-02 | Layouts | HDFC, SBI, ICICI, Axis, Kotak / Dr-Cr, generic signed amount; unknown file gives a helpful error | US1 |
| U-03 | Dates | dd/mm/yy, dd/mm/yyyy, dd-mm-yyyy, "5 Nov 2026", "5 November 2026", 05-Nov-26, ISO; 31/02 rejected | US1 |
| U-04 | Amounts | "1,23,456.78", "₹ 250", "(500)", "250 Dr", "250.00Dr", "250-", "-1,200.50"; hex and junk rejected | US1 |
| U-05 | Dedupe | Identical same-day lines get distinct ids; parsing twice gives the same ids | US1 |
| U-06 | Decode | UPI narrations in each bank's format; NEFT, IMPS, ATM, NACH, interest, charges, POS; SBI "TO/BY TRANSFER" prefix | US2 |
| U-07 | Merchants | Swiggy by UPI ID (High). `alice@okaxis` is not LIC, `bajaj.rahul@` is not Bajaj Finance, "OLA SMITH" is not Ola cabs | US2 |
| U-08 | Local shops | PhonePe, Paytm, BharatPe and GPay-business QR codes go Low with suggestions; "…STORES" maps to Groceries, "…HOTEL" to Food | US2/US3 |
| U-09 | Person to person | Phone-number UPI ID or a person's name goes to Transfers; UPI note "RENT" maps to Rent, "Dinner split" to Food | US2 |
| U-10 | Rails | Salary, interest, ATM, charges, refunds; ATM *deposit* is not a withdrawal; a SIP with "AMC" in it is not a bank charge | US2 |
| U-11 | Precedence | Your edit > note > rule > AI (applied to Low only) > automatic | US4/US5 |
| U-12 | Rules | Key includes direction (paying someone ≠ being paid by them); generic keys can't become rules | US4 |
| U-13 | Notes | Exact amount (±₹0.5), ±2 days, nearest date wins, one-to-one, never matched to credits | US5 |
| U-14 | Insights | Spend excludes transfers, investments and income; exact paise sums (30 × ₹19.99 = ₹599.70); recurring needs a subscription-type category over 2+ months or 3+ months otherwise; no crash on scattered amounts | US6 |
| U-15 | Joggers | Same-day, payee-history and amount-pattern hints | US3 |
| U-16 | Samples | Both fixtures give 84 rows; ≥95% of value and ≥65% of lines identified on first upload; ≥80% of lines after one rule per repeat payee | US2 |
| U-17 | Limits | 1 MB cell truncated to 2,000 characters; narration to 500 | NFR |
| U-19 | Encryption | Round trip; fresh IV; **value moved to another user or column fails**; tampering fails; legacy format only via migration; key rotation (`isCurrent`); unknown key version rejected | NFR |
| U-20 | Log scrubbing | Emails, UPI IDs, long numbers and query strings never reach logs | NFR / DPDP |
| U-18 | Masking | 13+ digit runs, 20+ digit runs, grouped card numbers, account keywords; 12-digit UPI refs and phone-number UPI IDs kept | NFR / DPDP |

## API end-to-end (`scripts/api-smoke.sh`)

| ID | Case | Expect |
|---|---|---|
| E-01 | Landing page; CSP and X-Frame-Options headers | 200; headers present |
| E-02 | Signup with weak password / without consent / from another site / valid | 400 / 400 / 403 / 202 "check your inbox" |
| E-02a | Sign in before confirming the email | 401 (same as a wrong password) |
| E-02b | Confirm with the wrong password / right password / reuse the link | 400 / 200 + session / 400 |
| E-02c | Sign up again with an existing email | Byte-identical 202 response (no enumeration) |
| E-02d | **Pre-hijack:** attacker signs up first with the victim's email; victim then signs up | Attacker's link can't be completed with the victim's password; victim's own link works; attacker's password never works |
| E-02e | Resend for an unknown email | 200, generic message |
| E-03 | Session cookie | HttpOnly (production: `__Host-` + Secure) |
| E-04 | Unauthenticated call to the API | 401 |
| E-05 | Upload HDFC (84 rows); re-upload; upload SBI; PDF file; unrecognised CSV | 201 + 84 / 0 added / 201 / 415 / 422 |
| E-06 | 168 transactions loaded | 168 |
| E-07 | "Remember for this payee" on the tea-stall UPI ID | All 32 visits relabelled |
| E-08 | Quick Capture ₹560 on 18 Nov | Matched to the 17 Nov movie payment |
| E-09 | Invalid note; impossible date (30 Feb) | 400 |
| E-10 | Budget; CSV export (with a byte-order mark for Excel) | 200; header row |
| E-11 | AI without key or opt-in | 400 |
| E-12 | User B: list / edit / delete / bulk-edit user A's data | 0 rows / 404 / 404 / 0 updated |
| E-13 | Database: no plaintext narrations | 0 rows |
| E-14 | Wrong password; 5 failures, then the correct password | 401; 429 |
| E-15 | Forgot password for an unknown email | 200 (same message) |
| E-16 | Logout, then reuse the old cookie | 401 |
| E-17 | Delete account | 200 |
| E-18 | Signup with a spoofed `X-Forwarded-For` after the limit | 429 |
| E-19 | Production CSP | Per-request nonce, no `unsafe-inline` scripts, every `<script>` carries the nonce; API responses `default-src 'none'` |
| E-20 | `GET /api/health` | `{status:"ok", db:"ok"}`, no data |
| L-01 | 25 users × 500-row upload, all at once | p95 < 2 s, 0 errors |
| R-01 | Backup → empty DB → restore | Row counts match for all 10 tables; every encrypted field decrypts |

## Browser walkthrough

| ID | Steps | Expect |
|---|---|---|
| B-01 | Sign up | Lands on Upload (new account) |
| B-02 | Upload both sample CSVs | Success banner per file; statements listed; month picker shows Oct and Nov |
| B-03 | Overview (Nov) | ₹ totals in Indian format; category bars; leakage ₹2,053 / 27 payments; recurring list shows only subscriptions and bills |
| B-04 | Review: tap a category on a repeated QR payee | "N payments updated"; focus moves to the heading; badge count drops (across months) |
| B-05 | Transactions: click a row | Edit dialog shows narration and joggers; Escape or backdrop closes it and focus returns |
| B-06 | Capture: add a note | Listed as "waiting" (apricot); "matched" (periwinkle) once a statement line matches |
| B-07 | Settings: budget, rule removal, export, change password, delete account | Each works; destructive actions need confirmation |
| B-08 | 390 px wide (phone) | No horizontal page scroll; tabs scroll; buttons at least 36 px |
| B-09 | Console | No errors or warnings |
| B-10 | Production build, strict CSP | App loads and is interactive (React hydrates); 0 CSP violations |
| B-11 | Lighthouse accessibility (mobile): `/`, `/login`, `/signup`, `/terms`, `/contact`, Overview, Review, Settings | 100, with 0 failed audits |
| B-12 | Every dropdown (month, Transactions filter, Review bulk category, Capture category, edit dialog) at 1440 and 375 px | Own chevron, vertically centred, 16 px from the right edge (12 px on the phone month pill); no native arrow; label never clipped |
| B-13 | 375 px header with the longest month ("September 2026") | Logo, month pill and Sign out fit on one row; month text not clipped; no horizontal scroll |
| B-14 | Edit dialog with a long payee name | Name wraps only where it would overflow, never mid-word on a normal name |
| B-15 | Landing, production build | Wix Madefor fonts load; hero photo and product capture load; photo credit in the colophon; 0 console errors under CSP |
| B-16 | Landing protection section below 60rem | Heading and list stack to one column; no horizontal scroll |
| B-17 | Landing at 375 px | Hero shows the phone crop of the Transactions list (`transactions-phone.png`); plain answers and raw UPI lines readable |
| B-18 | Landing "How we protect your data" | Each of the four sentences said once at title size; heading in the left column beside the list |
| B-19 | Landing "Upload, decode, confirm." | Lead sits under the heading; the third column carries "Tag one payment…" at title size |
| B-20 | `/login`, `/signup` at 1440 | Left half is the fog photograph with the promise and the photo credit on it; plain below 1024 px |
| B-21 | Review tab with items in other months | Badge = all months; the line says "N … this month, and M in other months" and N + M = badge |
| B-22 | Overview with no budgets | No "Grey line = budget" legend; the categories card ends at its content |
| B-23 | Capture tab | Opens with a page-level "Quick Capture" heading like the other tabs; the edit dialog shows the date once (weekday line) |

## Design gates (Hallmark `sloplint --render`)

| ID | Target | Expect |
|---|---|---|
| D-01 | `/`, `/login`, `/signup`, `/privacy`, `/terms`, `/contact` | 0 Floor FAIL in the rendered pages; every Reflex fixed or waived on the record in the `globals.css` stamp; every WARN fixed or dismissed |
| D-02 | Static pass in a Next.js project | Floor 50 and 76 can fire falsely (it groups by folder and reads credits only from `.html`); confirm in the served page (B-15, computed `overflow-wrap` on every h1/h2) |
