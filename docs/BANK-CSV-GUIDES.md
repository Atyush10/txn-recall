# How to download a bank statement for Recall

**Status:** Draft · **Version:** 2026-12 · For the upload screen's "how to get your CSV" guide and for support.

> **Read this first (for whoever publishes it).** Bank net-banking menus change often and differ between the old and new portals, the mobile app and account types. The steps below are written at the level we are confident about. They are **not** verified click-by-click against each bank's live site. Before launch, log in to each bank (or ask a colleague who banks there), follow the steps, and update the wording and the "Last verified" line. Don't quote menu labels to users as exact unless someone has just checked them.

## What Recall accepts today

| Format | Supported? | What to do |
|---|---|---|
| **CSV** (`.csv`) | Yes, up to 5 MB and 5,000 rows | Upload as is |
| **Excel** (`.xls`, `.xlsx`) | **Not yet** | Open the file in Excel, Google Sheets, LibreOffice or Numbers and use **File → Save As / Download → CSV (comma-separated)**. Upload the `.csv` |
| **Delimited / Text** (`.txt`) | Only if comma-separated | If the bank offers a "delimited" option, pick comma as the delimiter if asked, then rename or save as `.csv`. If it's tab- or pipe-separated, open it in a spreadsheet and save as CSV |
| **PDF** | **Not yet** (planned for v1.1 for the top 2 banks) | Download the Excel or CSV version instead. If your bank only offers PDF, Recall can't read it yet |

General tips for users:

- Pick **one account** and a **full month** (or the period since your last upload). Recall removes duplicates, so overlapping periods are fine.
- Don't edit the rows. You can delete the bank's logo or address lines at the top; Recall skips them anyway (it looks for the header row in the first 40 rows).
- Some banks password-protect downloaded files (commonly PDFs, sometimes spreadsheets). Open it with the password your bank gives you, then save a copy as CSV. Recall can't open password-protected files.
- Recall never needs your net-banking login. Download the file yourself and upload it.

---

## HDFC Bank

**Steps (NetBanking, desktop):**
1. Log in to HDFC Bank NetBanking.
2. Open your account's statement. HDFC's own FAQ describes two routes: a "Get Statement" option on the home screen, or **Accounts → choose the account → Account Statement**.
3. Choose the period.
4. Choose a download format. HDFC lists PDF, Excel, Text, Delimited and MS Money. Pick **Delimited** (comma) or **Excel**, then download.
5. If you got Excel, open it and **Save As → CSV**.

**Mobile app:** the app is mainly for viewing and PDF statements. Use NetBanking on a computer for a spreadsheet download.

**Expected headers:**
```
Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
```
Detected as "HDFC Bank" when the header contains `Narration` and `Closing Balance`. HDFC's export has several bank lines above the header and a summary block below; both are skipped. The separator line of asterisks under the header is skipped.

Verify against the current site before launch. Last verified: _not yet_.

## State Bank of India (SBI)

**Steps (OnlineSBI, personal banking):**
1. Log in to OnlineSBI.
2. Go to the accounts section (often labelled **My Accounts** or **My Accounts & Profile**) → **Account Statement**.
3. Select the account and the period (by date range or by month).
4. Choose **Excel** as the format (PDF is the other common option) and download.
5. Open the file and **Save As → CSV**.

Third-party guides report that long periods (many transactions) may be generated as a "pending statement" to download later instead of immediately. Not confirmed with SBI.

**YONO app:** usually produces PDF. Use OnlineSBI on a computer for a spreadsheet.

**Expected headers:**
```
Txn Date,Value Date,Description,Ref No./Cheque No.,Debit,Credit,Balance
```
Detected as "State Bank of India" when the header contains `Txn Date` and `Description`. `Txn Date` is used as the transaction date, not `Value Date`. SBI exports often include account holder and branch rows above the header; Recall ignores them and doesn't store them.

Verify against the current site before launch. Last verified: _not yet_.

## ICICI Bank

**Steps (Internet Banking):**
1. Log in to ICICI Bank Internet Banking.
2. Go to the bank accounts section → statements. ICICI's own page describes a route through **Bank Accounts → e-Statements → View Detailed Statement**; the label may differ on your screen.
3. Choose the account and the date range.
4. Download as **Excel/XLS** if offered (PDF is also available). Then open it and **Save As → CSV**.

**iMobile app:** usually PDF or email. Use Internet Banking on a computer for a spreadsheet.

**Expected headers:**
```
S No.,Value Date,Transaction Date,Cheque Number,Transaction Remarks,Withdrawal Amount (INR ),Deposit Amount (INR ),Balance (INR )
```
Detected as "ICICI Bank" when the header contains `Transaction Remarks`. `Transaction Date` is preferred over `Value Date`. ICICI's XLS often starts with a blank column and several title rows; after Save As CSV those become empty cells and are ignored.

Verify against the current site before launch. Excel availability for savings accounts not confirmed. Last verified: _not yet_.

## Axis Bank

**Steps (Internet Banking):**
1. Log in to Axis Bank Internet Banking.
2. Open the account statement section for your account (typically under **Accounts**).
3. Choose the period.
4. Download in a spreadsheet format (Excel or CSV) if offered, otherwise only PDF may be available. If you got Excel, open it and **Save As → CSV**.

We could not confirm from public sources that Axis offers a spreadsheet download for every account type. If only PDF is offered, Recall can't read it yet.

**Expected headers:**
```
Tran Date,CHQNO,PARTICULARS,DR,CR,BAL,SOL
```
Detected as "Axis Bank" when the header contains `PARTICULARS` and `SOL`. `DR`/`CR` are the debit and credit columns, `BAL` the balance. `SOL` (branch code) is not stored.

Verify against the current site before launch. Spreadsheet format not confirmed. Last verified: _not yet_.

## Kotak Mahindra Bank

**Steps (Net Banking):**
1. Log in to Kotak Net Banking.
2. Choose the account → statement (usually under **Accounts** / **Account Statement**).
3. Choose the period.
4. Pick a download format. Choose **Excel** or **CSV** if offered, otherwise PDF only may be available. If you got Excel, open it and **Save As → CSV**.

**Expected headers:**
```
Transaction Date,Description,Amount,Dr / Cr,Balance
```
Kotak uses a single `Amount` column with a separate `Dr / Cr` column. This layout is detected as "Kotak / Generic (Dr-Cr)" because the header alone doesn't uniquely identify Kotak. `DR`, `Dr`, `Debit` and `Withdrawal` mean money out; `CR`, `Cr`, `Credit` and `Deposit` mean money in. Some Kotak exports may use different column names (for example `Narration` or `Withdrawal (Dr)` / `Deposit (Cr)`); the generic rules below usually still match.

Verify against the current site before launch. Exact headers from a real Kotak export not yet confirmed. Last verified: _not yet_.

## Other banks

Most Indian banks let you download a statement from net banking:

1. Log in to your bank's net banking on a computer.
2. Look for **Accounts → Account Statement** (or "Statement", "Transaction History", "e-Statement").
3. Pick the account and period.
4. Download as **CSV**, **Excel** or **Delimited**. If you get Excel, open it and **Save As → CSV**.

Recall reads any CSV that has, in one header row within the first 40 rows:

| Needed | Column names Recall recognises (case, spaces and punctuation ignored) |
|---|---|
| **Date** | `Txn Date`, `Transaction Date`, `Tran Date`, `Date`, any column containing "date" that isn't a value date, then `Value Date` as a last resort |
| **Narration** | `Narration`, `Transaction Remarks`, `Remarks`, `Description`, `Transaction Description`, `Particulars`, `Details`, `Transaction Details` |
| **Money**, either | separate debit and credit columns: `Withdrawal…` / `Debit`, `Debit Amount`, `Dr`, `Debit (INR)` and `Deposit…` / `Credit`, `Credit Amount`, `Cr`, `Credit (INR)` |
| | **or** one amount column: `Amount`, `Amount (INR)`, `Transaction Amount`, with an optional type column `Dr/Cr`, `Cr/Dr`, `Type`, `Debit/Credit`. Without a type column, negative amounts (or amounts in brackets) are debits |
| Optional | Balance (any column containing "balance", or `Bal`); reference (any column containing "ref", "chq" or "cheque") |

Detected as "Generic" (or "Kotak / Generic (Dr-Cr)" when there's a type column).

Dates accepted: `DD/MM/YY`, `DD/MM/YYYY`, `DD-MM-YYYY`, `DD.MM.YYYY`, `DD Mon YYYY`, `DD-Mon-YY` and `YYYY-MM-DD`. US-style `MM/DD/YYYY` is read as day/month. Amounts accept Indian grouping (`1,23,456.78`), a `₹` sign, brackets for negatives, a trailing minus, and `Dr`/`Cr` suffixes (`250.00 Dr` is a debit).

## For support: debugging an upload that fails

| Symptom | Likely cause | Fix |
|---|---|---|
| "Couldn't recognise this statement…" | No header row with a date column, a narration column and debit/credit or amount columns in the first 40 rows | Ask which bank and format. Common causes: file is Excel saved with a `.csv` name, a PDF, a semicolon/tab-separated file, or the header is below row 40. Ask the user to open it and Save As CSV |
| "No transactions found in this file." | Header found, but no row below it has a valid date and narration | Date format not recognised (for example `MM/DD/YYYY` from a spreadsheet's locale change), or the period had no transactions. Ask the user to check the dates in the file |
| "N row(s) skipped (no valid date or amount)" | Opening/closing balance rows, totals, separators, or rows with a zero amount | Usually harmless. If many real rows are skipped, the date or amount column may hold an unexpected format (for example dates as Excel serial numbers like `46327` after a Save As) |
| File rejected before processing | Larger than 5 MB, more than 5,000 rows, or not `.csv` | Split by month, or Save As CSV |
| Wrong bank name shown | Detection uses header signatures; a bank's new export can look like another's | Harmless if the rows are right. Report the header row (not the data) to engineering |
| Dates shifted by a day or month | Spreadsheet changed date format on Save As | Ask the user to set the date column to text, or re-download as Delimited/CSV directly from the bank |

When escalating to engineering, send **only the header row** and the error message. Never ask users to send the statement file or full narrations to support.
