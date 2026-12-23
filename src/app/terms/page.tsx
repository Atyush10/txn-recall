import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Terms of Use: Recall" };


export default function Terms() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto box-content max-w-[34rem] px-4 sm:px-6 flex items-center py-4">
        <Link href="/" aria-label="Recall home" className="inline-flex min-h-11 items-center active:opacity-80 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto box-content max-w-[34rem] px-4 sm:px-6 pb-24 pt-10 text-base leading-[1.7] text-ink-2">
        <h1 className="min-w-0 text-[length:var(--text-3xl)] leading-[1.1] text-ink [overflow-wrap:break-word]">Terms of Use</h1>
        <div className="mt-4 space-y-1 text-sm text-muted">
          <p>Version 2026-12</p>
          <p>Please read these together with our <Link href="/privacy" className="text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">privacy notice</Link>.</p>
        </div>
        <p role="note" className="mt-6 inline-flex rounded-[var(--radius-pill)] border border-warn px-3 py-1 text-sm font-medium text-warn">
          Draft, needs legal review before launch
        </p>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Who can use Recall</h2>
          <p>You must be 18 or older and able to enter a binding contract under Indian law. By creating an account you confirm this.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">What Recall is, and isn’t</h2>
          <ul className="list-disc space-y-2 pl-6 marker:text-muted">
            <li>Recall reads bank statements you upload and helps you describe, categorise and review your own transactions.</li>
            <li>It is read-only. It never connects to your bank account and can’t move money.</li>
            <li>Everything Recall shows, including budgets and insights, is for information only. It is not financial, investment, tax or legal advice. Talk to a qualified professional before making decisions based on it.</li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Your responsibilities</h2>
          <ul className="list-disc space-y-2 pl-6 marker:text-muted">
            <li>Only upload statements for bank accounts that are yours, or that you are legally allowed to share.</li>
            <li>Keep your password private and tell us through the <Link href="/contact" className="text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">contact page</Link> if you think someone else has used your account.</li>
            <li>Check important figures against your bank’s own statement. Your bank’s records are the source of truth.</li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Acceptable use</h2>
          <p>You agree not to:</p>
          <ul className="list-disc space-y-2 pl-6 marker:text-muted">
            <li>upload someone else’s statement without their permission, or upload malware or files that aren’t statements;</li>
            <li>try to access another user’s data, probe or overload the service, or get around rate limits or security controls;</li>
            <li>scrape, resell or copy the service, or use it for anything unlawful.</li>
          </ul>
          <p>We may suspend or close accounts that break these rules.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Automatic categorisation can be wrong</h2>
          <p>Recall decodes bank narrations and guesses who you paid and why. Many lines, especially small UPI payments, can’t be identified from a statement alone. Each line shows a confidence level and the reason for its label. You can correct any label, and your edits always take priority.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Optional AI suggestions</h2>
          <p>AI suggestions are off by default. If you turn them on, the narration (with account numbers masked) and amount of lines we couldn’t identify are sent to Anthropic’s Claude API, which may process them outside India. AI results are suggestions only and are never shown as high confidence. You can turn this off at any time in Settings, which also deletes stored AI suggestions.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Deleting your data or account</h2>
          <p>You can delete all your transactions, or your whole account, from Settings. Deleting your account permanently erases your statements, transactions, rules, notes and budgets and signs you out everywhere. Backups age out within 30 days. We can’t recover deleted data.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Availability and changes to the service</h2>
          <p>We work to keep Recall available and secure, but we don’t promise it will always be available or error-free. We may change, add or remove features.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Limitation of liability</h2>
          <p>Recall is provided “as is”. To the extent the law allows, we are not liable for indirect or consequential losses, or for decisions you make based on information in Recall. Nothing in these terms limits any rights you have that can’t be limited by law.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Changes to these terms</h2>
          <p>We may update these terms. We’ll change the version above and, for significant changes, tell you in the app or by email before they take effect. If you keep using Recall after that, the new terms apply. If you don’t agree, you can delete your account.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Governing law</h2>
          <p>These terms are governed by the laws of India. Courts in India have jurisdiction over any dispute.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Contact</h2>
          <p>Questions, complaints or grievances: see the <Link href="/contact" className="text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">contact page</Link>.</p>
        </section>
      </main>
    </div>
  );
}
