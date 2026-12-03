/**
 * Strips sensitive identifiers from narrations before storage and before any AI call
 * (PRD: never store account numbers).
 * - Digits after account keywords (A/C, ACCT, ACCOUNT, AC NO): keep last 4
 * - Card numbers written in groups ("4111 1111 1111 1111", "4111-1111-1111-1111"): keep last 4
 * - Any unbroken run of 13+ digits (account/card/IBAN-like): keep last 4.
 *   UPI references are 12 digits and are kept; they identify the payment, not the account.
 * VPAs (which may contain a phone number) are kept: they're needed to recognise payees.
 */
export function maskSensitive(narration: string): string {
  return narration
    .replace(/\b(A\/C NO|A\/C|ACCT|ACCOUNT|AC NO)[\s.:#-]*(\d{5,})/gi, (_m, k: string, num: string) => `${k} XXXX${num.slice(-4)}`)
    .replace(/(?<![\w@.])\d{4}(?:[ -]\d{4}){2,4}(?![\w@])/g, (m) => `XXXX${m.replace(/\D/g, "").slice(-4)}`)
    .replace(/(?<![\w@.])\d{13,}(?![\w@])/g, (m) => `XXXX${m.slice(-4)}`);
}
