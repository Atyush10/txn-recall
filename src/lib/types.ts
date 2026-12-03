export const CATEGORIES = [
  "Food & Dining",
  "Groceries",
  "Transport",
  "Shopping",
  "Bills & Utilities",
  "Rent",
  "Entertainment & Subscriptions",
  "Health",
  "Insurance",
  "Travel",
  "Education",
  "Personal Care",
  "Investments",
  "EMI & Loans",
  "Transfers",
  "Cash",
  "Fees & Charges",
  "Income",
  "Uncategorised",
] as const;

export type Category = (typeof CATEGORIES)[number];

/** Categories that move money rather than spend it — excluded from "spend". */
export const NON_SPEND: Category[] = ["Transfers", "Investments", "Income"];

export type Rail =
  | "UPI"
  | "NEFT"
  | "IMPS"
  | "RTGS"
  | "ATM"
  | "CARD"
  | "NACH"
  | "CHEQUE"
  | "BILLPAY"
  | "INTEREST"
  | "CHARGES"
  | "SALARY"
  | "OTHER";

export type Confidence = "high" | "medium" | "low";

export type Source =
  | "user"
  | "note"
  | "rule"
  | "merchant"
  | "pattern"
  | "p2p"
  | "rail"
  | "ai"
  | "none";

export interface RawTxn {
  id: string;
  /** Occurrence number among identical (date, narration, amount) lines in one file */
  seq?: number;
  /** ISO date yyyy-mm-dd */
  date: string;
  narration: string;
  /** Negative = money out (debit), positive = money in (credit) */
  amount: number;
  balance?: number;
  ref?: string;
}

export interface Decoded {
  rail: Rail;
  payeeName?: string;
  vpa?: string;
  bank?: string;
  note?: string;
  ref?: string;
  /** UPI P2M (merchant) / P2A (person) marker when present */
  upiType?: "P2M" | "P2A";
}

export interface Enriched extends RawTxn {
  decoded: Decoded;
  description: string;
  category: Category;
  confidence: Confidence;
  /** Plain-English reason shown to the user */
  reason: string;
  source: Source;
  /** Stable key used for learned rules (VPA, payee name or cleaned narration) */
  payeeKey: string;
  /** Human-readable payee label used for "apply to all from …" */
  payeeLabel: string;
  /** Text and id of the Quick Capture note that matched, if any */
  userNote?: string;
  noteId?: string;
  /** Hint categories for low-confidence items */
  suggestions: Category[];
}

/** A per-transaction manual override */
export interface Override {
  description: string;
  category: Category;
}

export interface Rule {
  id: string;
  payeeKey: string;
  payeeLabel: string;
  description: string;
  category: Category;
  createdAt: string;
}

export interface QuickNote {
  id: string;
  date: string;
  amount: number;
  note: string;
  category?: Category;
  createdAt: string;
}

export interface ParseResult {
  bank: string;
  txns: RawTxn[];
  skipped: number;
  warnings: string[];
}
