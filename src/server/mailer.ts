import "server-only";
import { appendFile } from "node:fs/promises";
import { rateLimit } from "./ratelimit";

/**
 * Transactional email. Uses Resend when RESEND_API_KEY is set; otherwise logs in development.
 * In production without a provider, emails are NOT sent and an error is logged (reset flow degrades safely).
 */
const DEV = process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";

export async function sendEmail(to: string, subject: string, text: string): Promise<void> {
  // Hard daily cap per recipient across every email type: we can never be used to flood someone's inbox.
  const cap = await rateLimit(`mail:${to.toLowerCase()}`, 10, 24 * 3600);
  if (!cap.ok) return;
  const key = process.env.RESEND_API_KEY;
  if (key) {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.EMAIL_FROM || "Recall <no-reply@example.com>", to, subject, text }),
    });
    if (!res.ok) console.error("[mailer] send failed", res.status);
    return;
  }
  if (DEV) {
    // Test outbox (dev/CI only): lets end-to-end tests read verification and reset links
    if (process.env.EMAIL_OUTBOX_FILE) await appendFile(process.env.EMAIL_OUTBOX_FILE, JSON.stringify({ to, subject, text, at: new Date().toISOString() }) + "\n");
    console.info(`\n[mailer:dev] To: ${to}\nSubject: ${subject}\n${text}\n`);
  } else {
    console.error("[mailer] RESEND_API_KEY not configured; email not sent");
  }
}
