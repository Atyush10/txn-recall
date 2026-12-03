# Test results: Recall v1, 2 Dec 2026

| Suite | Result |
|---|---|
| Type-check (`tsc --noEmit`) | ✅ clean |
| Lint (eslint 9) | ✅ 0 errors, 0 warnings |
| Unit tests (`npm test`, vitest 5.1.2) | ✅ **349 passed** + 1 documented known gap (`it.fails`) |
| Coverage | ✅ 99.8% lines · 94% branches · 98% functions |
| API end-to-end, dev (`npm run smoke`) | ✅ **53 / 53**, three consecutive runs, 0 server errors |
| API end-to-end, production build (`SMOKE_MODE=prod`) | ✅ **47 / 47** |
| API end-to-end on Postgres (PGlite, Postgres 16 engine) | ✅ **48 / 48** (earlier build; CI re-runs on real Postgres 16) |
| Load gate: 25 × 500-row uploads at the same instant (PRD peak) | ✅ p95 **0.67–0.77 s** locally. CI on Postgres 16 (2-core runner, pool of 25, median of 3 bursts): **1.67 s, 1.70 s, 1.04 s** across 3 CI runs, all passed. 1 of the 9 individual bursts hit 2.22 s. Fails the build if the median is 2 s or more |
| Encrypted backup → restore | ✅ 2,184 transactions, all counts match, 2,232 / 2,232 fields decrypt; **tampered file rejected, 0 rows written** |
| Erasure (delete account) | ✅ user with 300+ rows → **0 rows** left in all 10 tables |
| Startup config check | ✅ unsafe production config → process exits 1 with the problems listed |
| Secret scan (source + client bundle) | ✅ none found |
| Exposed-file probe (21 paths incl. traversal) | ✅ all 404 |
| `npm audit` (all deps incl. dev) | ✅ **0 vulnerabilities** |
| Security headers (production) | ✅ 12 headers present, no `X-Powered-By` |
| Lighthouse accessibility, mobile (8 pages and screens) | ✅ 100, 0 failed audits |
| Production build | ✅ compiled |

## Identification on sample statements (no AI)

| Measure | HDFC Nov | SBI Oct |
|---|---|---|
| Lines | 84 | 84 |
| Identified by value, first upload | 99% | 99% |
| Identified by line count, first upload | 70% | 70% |
| Identified by line count, after one tag per repeat QR payee | ≥80% (unit test U-16) | |
| One tea-stall tag relabels | 32 payments across both months (E-07) | |

## Defects found by the ECC roles, and how each was resolved

| Found by | Defect | Resolution |
|---|---|---|
| Tester (`tdd-guide`) | Full month names not parsed; "…LTD" payees dropped; salary employer missing; empty description | Fixed in engine, tests added |
| Tester (`tdd-guide`) | "OLA SMITH" paid via a personal UPI ID labelled Ola cabs | Fixed (short brand words must match the whole name) |
| Security | Rate limits bypassed by spoofing `X-Forwarded-For` (HIGH) | Fixed. E-18 |
| Security | 1 MB narration slows the whole account (HIGH) | Fixed. U-17 |
| Security | Masking misses 20+ digit runs and grouped card numbers | Fixed. U-18 |
| Security | Victim lockout; forgot-password timing; non-atomic reset; zod advisory; body cap; purge | Fixed. See SECURITY.md |
| TypeScript reviewer | 32-bit dedupe id collisions; concurrent-upload 500; ₹2.14 cr overflow in Postgres `Int` (HIGH ×3) | HMAC fingerprint, P2002 → 409, `BigInt` paise |
| TypeScript reviewer | "250.00Dr" dropped; ATM deposit as withdrawal; SIP with "AMC" as a fee; rules ignored direction; float sums; 30 Feb accepted; noisy recurring | Fixed. Regression tests in `review-regressions.test.ts` |
| React reviewer | Contrast failures (green text, dark-mode danger button) | New tokens: `--good` #0a6e49 (≥4.5:1), `--bad-ink` |
| React reviewer | Focus lost after tagging or closing the dialog; no live region; unlabelled chips | Focus to heading or opener; persistent `aria-live`; labelled chips; skip link |
| React reviewer | Capture "matched" guessed on the client; stale budget inputs; refresh race; Upload forced on every refresh | Server `noteId`; keyed inputs; sequence guard; one-time redirect |
| Browser E2E (me) | Overview crashed (`reduce` of an empty array in `recurring`) after the recurring change | Fixed, regression test added |
| Browser E2E (me) | Test harness: Bash 3.2 brace-expanded JSON bodies into 4 requests | Script fixed (not an app bug) |

## Round 3: launch items and hardening (2 Dec 2026)

| Item | Evidence |
|---|---|
| Email verification + pre-hijack defence | E2E E-02a to E-02e; signup-flood check |
| AES-GCM AAD binding + strict tags | 11 crypto unit tests; local data re-encrypted (1,532 rows, re-run = 0) |
| Nonce CSP | Every `<script>` has the nonce; 0 violations; React interactive under the policy |
| Postgres | Migration applies; full suite 48/48 on Postgres 16 (PGlite) |
| Monitoring | `/api/health`; scrubbed JSON error logs; optional webhook |
| Security re-review (pass 2) | 5 MED + 10 LOW fixed; parallel-login burst now 5 tries (was 13) |

Performance fix (3 Dec 2026). CPU profiling under 25 simultaneous uploads found two hotspots:
- Encryption and HMAC keys were passed as raw bytes, so Node rebuilt a key object on every call: about 1.1 s of CPU per 50 uploads. Now cached as KeyObjects.
- Merchant matching scanned about 400 phrases per transaction. It's now an indexed lookup, proven identical to the old scan on 3,168 inputs.

Result: upload p95 went from 1.45 s to about 0.7 s locally, and list p95 from 285 ms to about 200 ms.

Defects found and fixed during this round:
- Restore wrote child rows before parents (failed above 500 rows).
- Dev email outbox inside the watched folder caused rebuilds, 500s and a dev-server crash under test.
- Env placeholder check inspected base64 text instead of key bytes.
- Startup check left the server serving 500s instead of exiting.
- My own claim that vitest 5 was installed when it wasn't. Caught by `npm ls`, then fixed and re-verified.

## Known gaps (not blocking the prototype; listed in SECURITY.md and the PRD)

- ~~Signup reveals whether an email is registered~~: fixed in round 3 (email verification, identical 202).
- ~~CSP allows inline scripts~~: fixed in round 3 (nonce CSP).
- ~~AES-GCM has no AAD binding~~: fixed in round 3 (user and column bound; row id is a documented v1.1 option).
- Identification targets are proven on the HDFC and SBI samples only. ICICI, Axis, Kotak and generic formats are parsed and unit-tested, but have no full reference statements yet.
- HDFC narrations with a hyphen *inside* a UPI ID (`zomato-order@paytm`) lose the part before the hyphen. The merchant is still found by name (an `it.fails` test documents this).
- PDF statements, Account Aggregator fetch and SMS auto-capture are on the v2 roadmap.
