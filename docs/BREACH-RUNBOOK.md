# Personal-data breach response runbook: Recall

**Status:** Draft, needs review by legal counsel / DPO before launch · **Version:** 2026-12
**Applies to:** the Recall production deployment (app runtime, database, backups, secrets, email provider, Anthropic API key).

> Legal timelines below are deliberately not hard-coded. Where this runbook says "as prescribed", confirm the current requirement with counsel and write the confirmed number into the contact sheet in section 2 before launch.

---

## 1. What counts as a breach

Under the DPDP Act 2023, a personal data breach is any unauthorised processing of personal data, or accidental disclosure, acquisition, sharing, use, alteration, destruction or loss of access to it, that compromises its confidentiality, integrity or availability. For Recall that includes:

- someone reading another user's data (IDOR, session theft, admin misuse);
- a copy of the database or a backup leaving our control;
- a leak of `ENCRYPTION_KEY_*`, `HMAC_KEY`, `DATABASE_URL`, `RESEND_API_KEY` or `ANTHROPIC_API_KEY`;
- narrations, notes or emails appearing in logs, error tracking or a third-party tool;
- losing data with no usable backup (an availability breach), including losing an encryption key.

When in doubt, open an incident. Closing a false alarm costs little.

## 2. Roles and contact sheet

Fill in names, phone numbers and a backup person for each role before launch. One person may hold several roles in a small team, but the incident lead must be named.

| Role | Responsibilities | Primary | Backup |
|---|---|---|---|
| **Incident lead** | Declares the incident and severity, owns the timeline and decision log, assigns tasks, decides when to close | _TBD_ | _TBD_ |
| **Engineering** | Containment, key rotation, session revocation, log preservation, forensics, fix and verification | _TBD_ | _TBD_ |
| **Legal / DPO / Grievance Officer** | Decides whether notification is required, drafts and files notices to the Data Protection Board and CERT-In, signs off user communication | _TBD_ | _TBD_ |
| **Comms** | User emails, in-app banner, status page, support macros, press enquiries | _TBD_ | _TBD_ |

External contacts to record: hosting provider support, database provider support, email provider (Resend), Anthropic (if the AI key or data sent to it is involved), outside counsel, and the current Data Protection Board and CERT-In reporting channels.

## 3. Severity levels

| Level | Description | Examples | Response |
|---|---|---|---|
| **SEV-1 Critical** | Confirmed or likely exposure of decrypted personal data, or of encryption keys together with the database | DB dump plus `ENCRYPTION_KEY_*` leaked; cross-user data access exploited at scale; attacker has runtime access | All hands immediately. Full first-hour checklist. Legal engaged within the first hour |
| **SEV-2 High** | Exposure of unencrypted personal data (emails, amounts, dates, balances, categories), or of ciphertext without keys, or a key leak without evidence of DB access | Backup bucket public; DB credentials leaked; `HMAC_KEY` or one encryption key leaked | Same day, with on-call engineering. Legal engaged the same day |
| **SEV-3 Medium** | Limited exposure affecting few users, or a vulnerability with no evidence of exploitation | One user saw another user's data once; narrations found in an error-tracker event | Within 1 business day. Legal decides on notification |
| **SEV-4 Low** | Near miss, no personal data exposed | Secret pushed to a private repo and revoked within minutes; failed attack blocked | Fix and record. Post-incident note only |

Severity can go up or down as facts change. Record every change and why.

## 4. First hour checklist

Start a decision log immediately (a shared doc with timestamps in IST). Record who did what and when. Do not discuss details in public channels.

### 4.1 Contain

- [ ] Identify the entry point if known (leaked credential, vulnerable endpoint, compromised machine or account) and close it: revoke the credential, disable the endpoint, or take the affected host out of service.
- [ ] If the attacker may still have access to the runtime, put the app into maintenance mode or scale it to zero. A short outage is better than continued exfiltration.
- [ ] Restrict database network access to the app runtime only. Rotate `DATABASE_URL` credentials (create a new DB user, update the secret, redeploy, then drop the old user).
- [ ] Revoke any compromised personal access to hosting, database, secrets manager or repository, and enforce 2FA.

### 4.2 Rotate keys

Which keys to rotate depends on what leaked. If unsure, rotate all of them.

| Secret | How to rotate | Side effects |
|---|---|---|
| `ENCRYPTION_KEY_V*` | Follow section 9: add a new version, switch `ENCRYPTION_KEY_CURRENT`, run `npm run reencrypt`, retire the old key | None for users if done in order. Do not delete the old key until re-encryption is verified |
| `HMAC_KEY` | No dual-key support today. Needs a migration that recomputes `fingerprintHash` and `payeeKeyHash` from decrypted values with the new key. Plan it with engineering; do not just swap the value | Swapping without migration breaks dedupe and rule lookup for existing data |
| `DATABASE_URL` | New DB user and password, update the secret, redeploy, drop the old user | Brief restart |
| `RESEND_API_KEY` | Revoke in the Resend dashboard, create a new key, update the secret, redeploy. Check the sending log for mail you didn't send | Password-reset emails fail until redeployed |
| `ANTHROPIC_API_KEY` | Revoke in the Anthropic console, create a new key, update the secret, redeploy. Review usage for unexpected calls | AI suggestions fail until redeployed (non-blocking) |

### 4.3 Revoke all sessions

Signs every user out everywhere. Session ids are stored as SHA-256 hashes, so a leaked `Session` table can't be replayed directly, but revoke anyway if session data or the runtime was touched.

```sql
DELETE FROM "Session";
DELETE FROM "PasswordResetToken";
DELETE FROM "EmailVerificationToken";
```

If passwords may be exposed (the `passwordHash` column leaked), also force a password reset for everyone: email every user a reset link and block login until they reset. Hashes are argon2id, which slows cracking but does not prevent it for weak passwords.

### 4.4 Disable signups

Set `SIGNUPS_DISABLED=true` and restart. New sign-ups return 503 ("Sign-ups are temporarily paused"), and existing users are not affected. If you can't change config quickly, block `POST /api/auth/signup` at the edge (firewall or proxy returning 503), or put the whole app into maintenance mode (that also blocks existing users).

### 4.5 Preserve evidence

- [ ] Export and store read-only copies of: hosting and access logs, app logs (with request IDs), database audit or query logs if enabled, secrets-manager access logs, repository audit log, email-provider sending log.
- [ ] Snapshot the database and any affected hosts **before** changing them further, where that doesn't delay containment.
- [ ] Extend log retention so nothing ages out during the investigation.
- [ ] Record hashes (SHA-256) of exported evidence files and who holds them.
- [ ] Do not wipe or rebuild compromised machines until engineering and legal agree evidence has been captured.

### 4.6 Brief legal

- [ ] Incident lead briefs Legal/DPO with: what happened, when we became aware, the current severity, and the facts known so far. The time we became aware matters for reporting deadlines, so record it precisely.

## 5. Assess what data could be exposed

Recall uses field-level AES-256-GCM encryption. Whether decrypted data is exposed depends on whether **the database and the keys** were both obtained. A database copy alone exposes everything in the "not encrypted" column.

| Data | Where | Protection |
|---|---|---|
| Narrations | `Transaction.narrationEnc` | Encrypted. Account and card numbers masked to last 4 before storage |
| User descriptions and AI descriptions | `Transaction.overrideDescEnc`, `aiDescEnc` | Encrypted |
| Rules: payee key, label, description | `Rule.payeeKeyEnc`, `payeeLabelEnc`, `descriptionEnc` | Encrypted |
| Quick Capture notes | `QuickNote.noteEnc` | Encrypted |
| Dedupe and rule lookups | `Transaction.fingerprintHash`, `Rule.payeeKeyHash` | HMAC-SHA256 with `HMAC_KEY`. Not reversible without the key; with the key, guessable values (for example a known UPI ID) can be confirmed |
| Passwords | `User.passwordHash`, `EmailVerificationToken.passwordHash` | argon2id hash. Weak passwords can be cracked offline |
| Sessions and tokens | `Session.id`, `PasswordResetToken.id`, `EmailVerificationToken.id` | SHA-256 of the token. Not replayable from the DB alone |
| **Email address** | `User.email` | **Not encrypted** |
| **Name (optional)** | `User.name`, `EmailVerificationToken.name` | **Not encrypted** |
| **Transaction dates** | `Transaction.date`, `QuickNote.date` | **Not encrypted** |
| **Amounts and balances** | `Transaction.amountPaise`, `balancePaise`, `QuickNote.amountPaise`, `Budget.amountPaise` | **Not encrypted** |
| **Categories** | `Transaction.overrideCategory`, `aiCategory`, `Rule.category`, `QuickNote.category`, `Budget.category` | **Not encrypted** |
| **Statement metadata** | `Statement.bank`, `fileName`, `periodStart`, `periodEnd`, row counts, upload time | **Not encrypted**. File names may contain a person's name or a partial account number |
| **Consent and settings** | `Consent` rows, `User.aiEnabled`, `emailVerifiedAt`, `createdAt` | **Not encrypted** |

**What we never store:** the uploaded file, full account numbers, customer IDs, branch or address details.

Even without keys, a database leak can reveal **who** uses Recall (email), **which bank** they use, their **balance history**, and a dated list of **amounts with spending categories**. Treat that as sensitive financial information, not as "encrypted therefore harmless".

**Third parties:** if AI suggestions were enabled for affected users, masked narrations and amounts were sent to Anthropic. A breach at our side doesn't change that, but a leaked `ANTHROPIC_API_KEY` could be used to run up cost. It doesn't give access to past requests through our account by itself; confirm with Anthropic's current documentation.

Answer and record:

1. Which tables and columns were accessed, and was it read, modify or delete?
2. Were any `ENCRYPTION_KEY_*` or `HMAC_KEY` values exposed at the same time?
3. Which users are affected (list of `userId` and emails), and how many?
4. Over what time window?
5. Is the data still exposed (for example a public backup), and has it been taken down?
6. Was any data altered or lost (integrity, availability)? Do we need to restore from backup?

## 6. Notification duties

The Legal/DPO role owns this section. Engineering supplies facts; it does not decide whether to notify.

### 6.1 Data Protection Board of India (DPDP Act 2023, s.8(6))

- The Act requires the Data Fiduciary to inform the Board of every personal data breach, in the form and manner **as prescribed under the DPDP Rules; confirm current timelines with counsel**.
- Public commentary on the DPDP Rules notified in November 2025 describes an initial intimation without delay followed by a more detailed report within a fixed window, and phased commencement of some obligations. Counsel must confirm which provisions are in force on the incident date and the exact deadlines. Do not rely on this runbook for the number.
- Expect to provide: description of the breach, nature, extent, timing and location, likely impact, causes, mitigation taken, remedial measures, and details of the notices sent to affected users.

### 6.2 Affected Data Principals (users)

- The Act also requires informing each affected user, **as prescribed under the DPDP Rules; confirm current timelines with counsel**.
- The notice should be in plain language and cover: what happened, when, what data was affected, likely consequences, what we've done, what they should do, and how to contact the Grievance Officer. Use the template in section 7.

### 6.3 CERT-In

- CERT-In's directions of 28 April 2022 (under s.70B of the IT Act) require reporting specified cyber security incidents, including data breaches and leaks, **within 6 hours** of noticing them. **Confirm with counsel** whether the incident type is covered, the current reporting channel and form, and whether later amendments change this.
- The same directions require keeping ICT system logs for a rolling 180 days within India. Confirm our log retention meets this before launch.

### 6.4 Others

- Hosting, database and email providers, if the incident involves their systems.
- Payment or banking partners: none today (Recall is read-only and has no bank integration).
- Law enforcement, if counsel advises (for example for extortion or theft of data).

Record each notification in the decision log: who sent it, when, to whom, and a copy of what was sent.

## 7. User communication template

Send from the support address. Legal signs off the final text. Don't speculate, and don't say data was "safe" until the investigation supports it.

```
Subject: Important: a security incident affecting your Recall account

Hi,

We're writing to tell you about a security incident that affected your Recall account.

What happened
On [date], we found that [plain description, for example: an unauthorised person accessed a copy of part of our database]. We stopped the access on [date/time].

What information was involved
[List exactly. For example: your email address, and the dates, amounts and categories of transactions you uploaded between [month] and [month]. Your transaction descriptions and notes are stored encrypted and [were / were not] readable.]

We never store your bank account number, customer ID or the statement files you upload, so these were not involved.

What we've done
- [Fixed the cause]
- Signed everyone out and [rotated our encryption keys]
- Reported the incident to [the Data Protection Board of India / CERT-In, as applicable]

What you can do
- [If passwords were involved:] Reset your Recall password using the link we've sent, and change it anywhere else you used the same one.
- Be careful with emails or calls that mention your bank transactions. We'll never ask for your password, OTP or bank details.
- You can export or delete your data at any time in Settings.

Questions
Contact our Grievance Officer, [name], at [email]. We'll acknowledge within 48 hours.

We're sorry this happened.

The Recall team
```

Also: an in-app banner pointing to the same text, a support macro for replies, and a short FAQ if more than a handful of users are affected.

## 8. Post-incident review

Hold within 5 business days of closing the incident. Blameless format.

- [ ] Timeline from first signal to resolution, including when we became aware and when each notification was sent.
- [ ] Root cause and contributing factors (technical and process).
- [ ] What worked, what didn't, what slowed us down.
- [ ] Confirm all compromised credentials were rotated and old key versions retired.
- [ ] Action items with owners and due dates (for example: HMAC key versioning, tighter log scrubbing).
- [ ] Update this runbook, SECURITY.md and, if needed, the privacy notice.
- [ ] Keep the decision log, evidence and notifications for the retention period counsel advises.

## 9. Encryption key rotation procedure

Ciphertext is stored as `<keyVersion>.<iv>.<tag>.<ciphertext>`. `src/server/crypto.ts` encrypts with the version in `ENCRYPTION_KEY_CURRENT` and decrypts using the version written in each value, so old and new keys work side by side during rotation.

1. **Generate a new key** (32 bytes, base64):
   ```bash
   node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
   ```
2. **Add it** to the secrets manager as `ENCRYPTION_KEY_V2` (or the next unused version). Keep `ENCRYPTION_KEY_V1` in place. Back up the new key the same way as the old one.
3. **Switch new writes** by setting `ENCRYPTION_KEY_CURRENT=v2` and redeploying. From now on, new and updated fields are written with v2, and existing v1 values still decrypt.
4. **Re-encrypt existing data** with v2:
   ```bash
   npm run reencrypt
   ```
   Run it against production with the same environment as the app (both keys present). It should be safe to re-run if interrupted.
5. **Verify** that no value still uses the old version. For example, on Postgres:
   ```sql
   -- Current format is "a1.<keyVersion>.…"; anything not on the new version (or legacy unbound "v1.…") remains
   SELECT count(*) FROM "Transaction" WHERE "narrationEnc" NOT LIKE 'a1.v2.%'
      OR "overrideDescEnc" NOT LIKE 'a1.v2.%' OR "aiDescEnc" NOT LIKE 'a1.v2.%';
   SELECT count(*) FROM "Rule" WHERE "payeeKeyEnc" NOT LIKE 'a1.v2.%'
      OR "payeeLabelEnc" NOT LIKE 'a1.v2.%' OR "descriptionEnc" NOT LIKE 'a1.v2.%';
   SELECT count(*) FROM "QuickNote" WHERE "noteEnc" NOT LIKE 'a1.v2.%';
   ```
   All counts must be 0. Also spot-check a few accounts in the app, and check logs for `[crypto] undecryptable value`.
6. **Retire v1**: remove `ENCRYPTION_KEY_V1` from the runtime environment and redeploy. If the rotation is routine (not a leak), keep an offline, access-controlled copy until all backups encrypted with v1 data have aged out (30 days), then destroy it. If v1 leaked, remember that existing backups still contain v1 ciphertext: restrict and expire those backups.
7. Record the rotation in the decision log or change log.

`npm run reencrypt` (scripts/reencrypt.ts) is idempotent and resumable, and it reports how many rows failed (exit code 1 if any did). Before launch, rehearse it once against a restored copy of production data.

**Never** delete the only copy of a key that live data or backups still need. Losing every copy of a key makes the fields encrypted with it permanently unreadable, which is itself a breach of availability.
