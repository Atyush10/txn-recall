# PRD: Recall, monthly bank statement reconciliation made automatic

**Owner:** Product · **Status:** Production v1, draft for build · **Date:** 2 Dec 2026
**Change from previous version:** the browser-only prototype is now a multi-user, server-backed production platform. Statement processing, storage and enrichment move to the server, behind user accounts, with encryption at rest.

---

## 1. Problem statement

Individuals who review their monthly bank statement can't remember what each transaction was for once 15 to 30 days have passed.

| Pain | Evidence / example |
|---|---|
| UPI narrations are cryptic | `UPI/DR/434512345678/Q912345678/YESB/q912345678@ybl/Payment` gives no merchant name |
| Small payments can't be identified | ₹50 to ₹200 at tea stalls, auto-rickshaws and kirana shops, often 30 to 60 a month |
| Tagging after the fact is tedious | 100 to 200 lines a month, each tagged by hand |
| No automatic description or category | Expense tracking and budgeting stall, and most people give up after month 1 |

**Root cause:** the context (what, why, with whom) exists only at the moment of payment. The bank statement loses it, and memory loses it within days.

## 2. Product-lens critique and decisions

| Question | Answer | Decision for v1 |
|---|---|---|
| Is this the right problem? | Yes, but the job is not "categorise transactions". It is **"tell me where my money went, and let me trust the answer, in under 5 minutes."** Categorisation alone is commodity (every bank app does a weak version). | Lead every screen with "% of spend identified" and "what's left to review", not with charts. |
| What is the sharpest wedge? | The **unidentifiable small UPI payment to a local QR or a person**. Banks and generic trackers fail there; it is 30 to 60 lines a month and the reason people quit. | Optimise the engine, inbox and bulk-tag for ₹<200 local-QR and P2P lines first. Brand dictionary coverage is secondary. |
| Why would users come back monthly? | (1) Month 2 is visibly faster because learned rules do the work. (2) Quick Capture notes made during the month pay off on upload day. (3) A month-over-month view only exists if they keep uploading. | Show "Reconciled in X min, Y lines auto-identified by your rules" after every upload. Send one statement-day reminder email per month (opt-out). Month-over-month comparison on the insights page. |
| Biggest threat to retention | Monthly friction of downloading a CSV from net banking, and distrust of uploading bank data to a server. | Per-bank "how to download your CSV" guide in the upload screen. Plain-language privacy page and a visible "what we store / what we never store" panel. |
| Biggest threat to the wedge | Quick Capture is only useful if it is faster than forgetting. | Quick Capture must be 1 screen, 3 fields, usable from a mobile home-screen shortcut (installable web app). |
| What are we NOT building? | Anything that moves money, pulls data automatically from banks, or gives financial advice. | See section 12, Out of scope. |

## 3. Goals

1. Turn every statement line into a **human-readable description and category**, with a confidence level and the reason.
2. Reduce manual work to a **short, fast Review inbox**. One tag teaches the system and fixes matching past and future lines.
3. Capture context **at the moment of payment** cheaply, so recall is not needed later.
4. Make **budgets and spend insight** usable from the first upload.
5. Be **safe to trust with bank data**: per-user isolation, encryption at rest, minimal data, full deletion on request.

## 4. Personas

- **Salaried professional (primary):** 25 to 40, UPI-heavy, about 150 transactions a month, wants to know where the money went.
- **Household budget keeper:** tracks groceries, domestic help and utilities against a monthly budget.
- **Freelancer:** separates business from personal spend for tax and reimbursement.

All users must be 18 or older (avoids DPDP verifiable parental consent requirements in v1).

## 5. Solution overview

Recall is a responsive web app (mobile-first, installable). Users sign up with email and password. Statement CSVs are uploaded and processed **on the server**; results are stored per user in a server-side database with sensitive fields encrypted.

```
Upload CSV ─► Parse ─► Strip account data ─► Dedupe ─► Decode narration ─► Identify payee ─► Categorise ─► Confidence
                                                                              ▲                                 │
                                         Learned rules ◄──── user tags ───────┤                                 ▼
                                         Quick Capture notes ─────────────────┤        High → auto-done · Medium/Low → Review inbox
                                         Claude API fallback (opt-in) ────────┘
```

### 5.1 Pipeline

| Stage | What it does |
|---|---|
| **Parse** | Auto-detects the column layout of HDFC, SBI, ICICI, Axis, Kotak and a generic CSV: date, narration, debit/credit or signed amount, optional balance and reference. Handles `DD/MM/YY`, `DD-MM-YYYY`, `DD Mon YYYY` and Indian number formats (`1,23,456.78`). Amounts converted to **integer paise**. Rows that can't be parsed are listed with the reason; they never fail the whole file. |
| **Strip account data** | Discards account number, customer ID, branch and address fields from headers and metadata rows. Account-number patterns inside narrations are masked to last 4 digits before storage. Raw file is never stored. |
| **Dedupe** | Each line gets a per-user fingerprint (date + amount + direction + normalised narration + bank reference if present + occurrence number for identical lines in the same file). Re-uploading the same or an overlapping statement adds only new lines and never overwrites a user's tags or notes. |
| **Decode** | Splits the narration into rail (UPI / NEFT / IMPS / RTGS / ATM / POS / NACH / ACH / card / charges / interest / salary), payee name, UPI ID (VPA), payee bank, UPI note and reference number. |
| **Identify** | In priority order: (1) the user's learned rules, (2) a matching Quick Capture note, (3) merchant dictionary of about 120 Indian brands (matched on VPA and name), (4) VPA patterns for local-shop QR codes (Paytm / PhonePe / BharatPe / GPay business), (5) person-to-person detection, (6) rail rules (ATM, salary, interest, EMI, charges), (7) Claude API fallback if the user opted in. Steps 1 to 6 are deterministic and run synchronously. |
| **Categorise** | 16 categories: Food & Dining, Groceries, Transport, Shopping, Bills & Utilities, Rent, Entertainment & Subscriptions, Health, Travel, Education, Investments, EMI & Loans, Transfers, Cash, Fees & Charges, Income; plus *Uncategorised*. |
| **Confidence** | High / Medium / Low, with a plain-English **"why"** (for example "Matched Swiggy from the UPI ID `swiggy@icici`" or "Your rule: Raju Tea Stall"). Medium and Low go to Review. AI results are capped at Medium. |

### 5.2 Memory joggers (Review inbox)
Each inbox item shows hints to help the user remember:
- **Same-day context:** "Same day: Uber ₹240, PVR ₹560".
- **Payee history:** "You've paid this UPI ID 7 times (avg ₹58)".
- **Amount pattern:** "Small payment to a local QR, likely food, snacks or a local purchase".
- **Suggested categories** as one-tap chips.

### 5.3 Learn once, apply everywhere
Tagging a line offers **"Apply to all from this payee"**. This creates a rule keyed on the VPA (or normalised payee name if no VPA), which immediately updates matching past lines and applies to future uploads. Manual edits on individual lines always win over rules. Bulk-select tags many lines at once (for example all ₹<100 local-QR payments → "Snacks/Tea"). Rules are listed, editable and deletable on a Rules page.

### 5.4 Quick Capture (prevention, not cure)
A 3-second note at payment time: **amount (required), note (required), category (optional)**; date defaults to now. On upload, each note is matched to one debit line by **exact amount and date within ±2 days**. If several lines qualify, the closest date wins; on a tie, the user picks in the inbox. The note becomes the line's description at High confidence. Unmatched notes stay visible for 60 days, then are flagged as "never matched".

### 5.5 Insights, budgets, export
- Month summary: money in, money out, net, % identified (count and value).
- Spend by category; monthly budget per category with progress and over-budget alert (in-app).
- Top payees; **recurring payments** (same payee, amount within ±10%, in ≥2 consecutive months); **small-payment leakage** (total and count of debits under ₹200).
- Month-over-month comparison by category.
- CSV export of a selected month or range: date, description, category, amount (₹, 2 decimals), direction, confidence, note.

## 6. User stories and acceptance criteria

### 6.1 Accounts and sessions

| # | Story | Acceptance criteria (Given / When / Then) |
|---|---|---|
| A1 | As a new user, I sign up with email and password | **Given** an unused email and a password meeting policy (§7.1) **when** I submit **then** an account is created, I'm logged in, and I see the onboarding/upload screen. **Given** a password under 10 characters or on the common-password list **when** I submit **then** I see a specific inline error and no account is created. **Given** an email already registered **when** I submit **then** the response is identical to success-pending (no account enumeration) and the owner gets an email. **Given** I have not ticked consent to the privacy notice and confirmed I'm 18+ **then** sign-up is blocked. |
| A2 | As a user, I log in | **Given** correct credentials **then** a new session is created and a fresh httpOnly cookie is set (old session ID never reused). **Given** wrong credentials **then** I see "Email or password is incorrect" (same message for unknown email). **Given** 5 failed attempts on one account in 15 min **then** further attempts for that account are refused for 15 min and the response is HTTP 429. |
| A3 | My session ends safely | **Given** 12 h of inactivity or 7 days since login **when** I make any request **then** I'm redirected to login and the session row is invalid. **When** I log out **then** the session row is deleted and the cookie cleared; replaying the old cookie returns 401. **When** I change my password **then** all my other sessions are revoked. |
| A4 | I reset a forgotten password | **When** I request a reset **then** I always see "If that email exists, we've sent a link". The link is single-use, expires in 30 min, and using it revokes all sessions. Requests are limited to 3 per email per hour. |
| A5 | My data is visible only to me | **Given** user B knows the ID of user A's transaction, rule, note or budget **when** B requests, edits or deletes it via UI or API **then** the response is 404 and nothing changes. Automated tests cover every resource endpoint. |

### 6.2 Core reconciliation

| # | Story | Acceptance criteria |
|---|---|---|
| US1 | I upload my bank CSV and see readable transactions | **Given** a valid HDFC, SBI, ICICI, Axis, Kotak or generic CSV ≤5 MB **when** I upload **then** the format is auto-detected and named ("Detected: HDFC"), every row is either imported or listed as skipped with a reason, and results show in < 2 s for 500 rows (deterministic engine). **Given** a file > 5 MB, > 5,000 rows, or not a CSV **then** it is rejected with a clear message before processing. **Given** unrecognised columns **then** the error lists the headers found and the ones expected. |
| US1b | Re-uploading doesn't create duplicates | **Given** I've already uploaded November **when** I upload the same file again **then** 0 new lines are added and I see "0 new, 152 already imported". **Given** an overlapping statement (15 Nov to 15 Dec) **then** only lines not already stored are added. **Given** two identical ₹20 payments to the same VPA on the same day **then** both are kept. **Given** I'd tagged a line **when** it reappears in a re-upload **then** my tag and note are unchanged. |
| US2 | I see a description and category for each line | **Given** the reference sample statements **then** on first upload ≥95% of debit value and ≥65% of debit lines (by count) are High or Medium without AI (the remainder is mostly anonymous ₹20–₹200 QR payments no statement can identify), and after one tag per repeat payee ≥80% by count, and every line shows a "why". Amounts display as ₹ with Indian grouping, computed from paise without rounding drift. |
| US3 | I review only the uncertain ones | Inbox shows only Medium/Low lines, sorted by date, each with memory joggers and category chips. **When** I tag a line **then** it leaves the inbox and the % identified updates without a full page reload. Inbox is fully usable by keyboard. |
| US4 | I tag once and similar lines update | **When** I tag with "Apply to all from this payee" **then** all my past lines with that VPA/payee update within 1 s, except ones I edited manually, and the next upload applies the rule. **When** I delete the rule **then** future uploads no longer use it; past lines keep their current values. |
| US5 | I note a payment when I make it | **Given** a Quick Capture note "₹60, chai with Ravi" on 3 Nov **when** a statement with a ₹60 debit on 4 Nov is uploaded **then** that line's description is "chai with Ravi" at High confidence and the note shows as matched. **Given** the debit is on 6 Nov **then** no match. **Given** two ₹60 debits on 3 and 5 Nov **then** the 3 Nov line matches. A note matches at most one line. |
| US6 | I see where my money went and how I'm doing against budget | Category breakdown matches the sum of line amounts exactly (paise). Budget progress shows spent / budget and turns to an over-budget state (text + icon, not colour only) above 100%. Recurring payments and small-payment leakage are listed with the lines behind them. Every chart has an accessible table equivalent. |
| US7 | I take the result elsewhere | **When** I export a month **then** I get a UTF-8 CSV with the columns in §5.5, only my own data, no account numbers, and any cell starting with `=`, `+`, `-`, `@` is escaped against formula injection. |
| US8 | I choose whether AI helps | AI fallback is **off by default**. **When** I turn it on **then** I see what is sent (narration with account data masked, amount), to whom (Anthropic, outside India), and why, and my consent is recorded with a timestamp and notice version. **Given** AI is on **then** only lines still Low after deterministic steps are sent, results are capped at Medium, and a failure or timeout leaves lines in the inbox without blocking the upload. **When** I turn it off **then** no further calls are made for my data. |
| US9 | I delete my data or my account | **When** I choose "Delete all my transactions" and confirm **then** transactions, notes, rules and budgets are hard-deleted and the account stays. **When** I choose "Delete my account" and re-enter my password **then** all my rows and sessions are hard-deleted immediately, I'm logged out, I get a confirmation email, and backups age out within 30 days. |

## 7. Non-functional requirements

### 7.1 Security

| Area | Requirement |
|---|---|
| Passwords | Minimum 10 characters, maximum 128; reject the top 10,000 common/breached passwords; no composition rules. Hash with argon2id (or bcrypt cost ≥12). Never logged. |
| Sessions | Random 256-bit session ID stored hashed in the DB. Cookie: `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`. Idle timeout 12 h, absolute 7 days. New ID on login (no fixation). Revoke all on password change/reset and account deletion. |
| Rate limiting | Login: 5 failures per account and 20 per IP per 15 min. Sign-up: 5 per IP per hour. Password reset: 3 per email per hour. Upload: 20 per user per hour. AI calls: capped per user per day. Return 429 with `Retry-After`. |
| CSRF | All state-changing requests are non-GET and check the `Origin` header against an allowlist, plus `SameSite=Lax` cookies (or a synchroniser token). |
| Access control (OWASP A01) | Every DB query is scoped by the session's `userId` at the data-access layer, never by an ID from the client alone. Cross-user access returns 404. Covered by automated tests per endpoint. |
| Cryptography (A02) | AES-256-GCM, unique random 96-bit IV per value, for: raw narration, decoded payee name / VPA, user notes, Quick Capture notes, user-entered descriptions. Key from a secrets manager / env var, never in code or DB; ciphertext stores a key version so keys can be rotated. Fields needed for matching (VPA, dedupe fingerprint) use a keyed HMAC "blind index", not plaintext. TLS 1.2+ everywhere; HSTS. |
| Injection (A03) | ORM-parameterised queries only. CSV parsing treats all cells as data. Output encoded by the UI framework; no raw HTML from user or narration data. CSP blocks inline scripts. |
| Uploads | ≤5 MB and ≤5,000 rows, checked on stream before full read; `.csv` / `text/csv` only; processed in memory; raw file discarded after parsing. |
| Misconfiguration (A05) | Security headers (CSP, HSTS, X-Content-Type-Options, frame-ancestors none, Referrer-Policy). No stack traces to clients. Debug off in production. |
| Components (A06) | Dependency vulnerability scan in CI; no high/critical issues open at launch. |
| Auth failures (A07) | Generic login and reset messages (no account enumeration); lockout per A2. |
| Logging (A09) | Audit log of auth events (sign-up, login success/fail, logout, password change, AI consent change, data/account deletion) with user ID, time, IP. Logs never contain narrations, notes, passwords, tokens or full emails. |
| SSRF (A10) | The only outbound call is the Claude API on a fixed host; no user-supplied URLs are fetched. |

### 7.2 Privacy and compliance (India)

| Topic | Requirement |
|---|---|
| DPDP Act 2023: notice and consent | Clear notice at sign-up: what we collect, purpose, retention, rights, grievance contact. Consent is a separate unticked checkbox. Store consent record (user, time, notice version). AI fallback needs its own separate consent (US8). |
| Purpose limitation | Data used only to reconcile and show the user's own finances. No sale, ads, profiling or model training. Any shared-merchant-directory idea (v2) needs fresh consent and anonymisation. |
| Data minimisation | **Account numbers, customer IDs and branch details are never stored.** Raw files are not kept. AI calls receive narration (account-masked) and amount only, never name, email or account details. |
| Rights | Access (view and CSV export), correction (edit any line), erasure (US9), withdraw consent (turn off AI; delete account). Grievance officer email published; respond within 30 days. |
| Retention | Data kept while the account is active. Accounts inactive for 24 months get a warning email, then deletion 30 days later. Backups retained ≤30 days. |
| Breach | Incident runbook includes notifying the Data Protection Board of India and affected users per DPDP Rules. |
| Cross-border | Claude API processing happens outside India; disclosed in the AI consent notice. Primary DB hosted in an India region where possible. |
| Children | 18+ only, confirmed at sign-up. |
| RBI | Not applicable: Recall does not move money, hold funds, or access bank accounts (no AA in v1). Re-assess before Account Aggregator integration in v2. |

### 7.3 Performance, availability, observability, accessibility

| Area | Requirement |
|---|---|
| Performance | 500-row statement: upload to results < 2 s at p95 with **10 simultaneous uploads per app instance** (the defined peak: about 10× the expected v1 upload rate; scale out with more instances beyond that) (server parse + dedupe + deterministic enrichment + save; AI excluded and runs after). Inbox and dashboard API p95 < 500 ms for a user with 24 months of data (~4,000 lines). Rule apply-to-past < 1 s for 4,000 lines. |
| Availability | 99.5% monthly uptime for v1. Daily encrypted backups; RPO 24 h, RTO 4 h; restore tested before launch. |
| Observability | Structured logs with request ID; error tracking; metrics for upload success rate, parse failures by bank, processing time, AI call latency/errors, auth failures and 429s. Alerts on error rate > 2% over 5 min, upload p95 > 2 s, DB unavailable. |
| Accessibility | WCAG 2.2 AA: full keyboard operation, visible focus not obscured, target size ≥24×24 px, contrast ≥4.5:1, labelled form fields with error text linked to inputs, confidence and budget state not shown by colour alone, charts with table alternatives, works at 320 px width and 200% zoom. |
| Compatibility | Latest two versions of Chrome, Safari (iOS and macOS), Firefox, Edge. Mobile-first layouts. |

## 8. Requirements that shape the data model and API

- **Money:** all amounts are integers in paise plus a direction (debit/credit). No floats anywhere, including budgets and totals.
- **Tenancy:** every user-owned table has a non-null `userId` with an index; deleting a user cascades to all of them.
- **Encrypted fields:** narration, payee name, VPA, notes, user descriptions are stored as ciphertext (with key version). Lookups use HMAC blind indexes (`vpaHash`, `fingerprintHash`). Text search on narration is not supported server-side in v1.
- **Dedupe:** unique constraint on (`userId`, `fingerprintHash`), with occurrence number in the fingerprint so identical same-day lines survive.
- **Provenance:** each line stores `source` of its description/category (rule, capture, dictionary, pattern, p2p, rail, ai, manual), `confidence`, and `why`. Manual edits are flagged so rules never overwrite them.
- **Consent records:** separate table for privacy notice and AI consent (version, granted/withdrawn, timestamp).
- **Upload record:** bank detected, rows imported / skipped / duplicate, timestamps. No file content.
- **Sessions:** DB table with hashed token, `userId`, created, last seen, expiry.

## 9. Success metrics

| Metric | Target (first 90 days) |
|---|---|
| Activation: first statement uploaded within 24 h of sign-up | ≥60% |
| Auto-identification without AI, first upload (count / value) | ≥65% / ≥95% (measured on samples: 70% / 99%) |
| Auto-identification after month-1 rules (count) | ≥80% |
| Time to reconcile a month (upload to inbox zero), median | < 5 min in month 1; < 2 min by month 3 |
| Unknowns remaining after review | < 5% of lines |
| Month-2 retention (uploads a second month) | ≥50%; month-3 ≥35% |
| Manual tags per month, month 1 → month 3 | Down >60% |
| Quick Capture: notes per active user per month; match rate | ≥10; ≥70% matched |
| AI fallback opt-in rate; lift in identification for opted-in users | Track; target ≥+5 pts |
| Upload success rate (no fatal parse error) | ≥98% |
| Cross-user data exposure incidents | 0 |

## 10. Risks and mitigations

| Risk | Mitigation |
|---|---|
| Bank CSV formats vary and change | Header-based detection, generic fallback, clear error listing unrecognised columns; parse-failure metric per bank triggers a fix. |
| Wrong auto-category reduces trust | Show the "why", one-tap correction, promote corrections to rules, cap AI at Medium. |
| P2P payments are ambiguous | Default to Transfers at Medium, keep in inbox, learn per person. |
| Users won't trust a server with bank data | Minimal storage (no account numbers, no raw files), field encryption, visible privacy panel, one-click delete, AI opt-in only. |
| Encryption key loss or leak | Key in secrets manager, versioned for rotation, access limited to the app runtime; documented rotation and recovery procedure. |
| Monthly CSV download friction | Per-bank download guides; reminder email; AA integration in v2. |
| AI cost or outage | Only Low lines after deterministic steps are sent; per-user daily cap; results cached per VPA; non-blocking failure. |

## 11. Launch readiness checklist (all must be true to ship v1)

**Product**
- [x] All acceptance criteria in §6 pass in automated tests (unit + integration + end-to-end for A1 to A5 and US1 to US9).
- [ ] ≥95% of value and ≥65% of lines auto-identified on first upload of the reference sample set for each of the 6 supported formats; ≥80% of lines after month-1 rules.
- [x] Per-bank CSV download guides written (docs/BANK-CSV-GUIDES.md; menu paths to verify on live sites) for HDFC, SBI, ICICI, Axis, Kotak.

**Security**
- [x] Cross-user access tests pass for every endpoint (A5).
- [x] Auth rate limits, lockout, session expiry and revocation verified.
- [ ] Encrypted fields confirmed as ciphertext by inspecting the production DB directly; keys not in repo, image or DB.
- [ ] Dependency scan clean of high/critical; security headers verified; independent security review / pen test of auth, upload and export completed with no open high findings.

**Privacy and legal**
- [ ] Privacy notice, terms and AI consent text published and versioned; grievance officer contact live.
- [x] Account and data deletion verified end-to-end (no rows remain for the user ID).
- [x] Logs verified free of narrations, notes, passwords and tokens.
- [x] Breach response runbook written (docs/BREACH-RUNBOOK.md).

**Operations**
- [ ] Postgres in production with migrations applied by CI; backups running and one restore tested.
- [ ] Monitoring, error tracking and alerts live and tested.
- [ ] Transactional email (password reset, deletion confirmation, monthly reminder) working with SPF/DKIM.
- [x] Load test: 500-row upload p95 < 2 s at 10 simultaneous uploads per instance (CI gate on Postgres 16, 2-core runner). Stress run of 25 at the same instant is reported, not gated: 1.29 s on a 10-core Mac, 2.1 s on the 2-core runner.

**Accessibility**
- [~] WCAG 2.2 AA: automated (Lighthouse 100 on all screens) and keyboard/focus fixes done; **manual screen-reader pass still to do**.

## 12. Out of scope for v1

- Live bank connections (Account Aggregator / Sahamati) and any automatic statement fetch.
- PDF or Excel statements; credit card statements.
- SMS or notification reading, native mobile apps, home-screen widgets (v1 uses an installable web app shortcut).
- Moving money, payments, bill pay, or any RBI-regulated activity.
- Investment, tax filing, or financial advice.
- Shared/family accounts, multiple accounts merged into one view, split-with-friends.
- Social login (Google/Apple), passkeys and 2FA (planned v1.1).
- Crowd-sourced shared merchant directory.
- Server-side full-text search over narrations.
- Paid plans and billing.

## 13. Roadmap

- **v1 (this release):** accounts, server-side CSV upload with dedupe, enrichment engine with opt-in AI fallback, Review inbox, rules, Quick Capture, insights and budgets, export, data and account deletion.
- **v1.1:** 2FA / passkeys, Google sign-in, email verification enforcement, PDF statements for the top 2 banks.
- **v2:** Account Aggregator consent-based fetch, Android SMS/notification listener for automatic capture, anonymised shared merchant directory (fresh consent).
- **v3:** multiple accounts and credit cards, receipt photo matching, split-with-friends reconciliation, tax/reimbursement pack.
