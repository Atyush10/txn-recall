import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Privacy notice: Recall" };


export default function Privacy() {
  return (
    <div className="min-h-dvh">
      <header className="mx-auto box-content max-w-[34rem] px-4 sm:px-6 flex items-center py-4">
        <Link href="/" aria-label="Recall home" className="inline-flex min-h-11 items-center active:opacity-80 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto box-content max-w-[34rem] px-4 sm:px-6 pb-24 pt-10 text-base leading-[1.7] text-ink-2">
        <h1 className="text-[length:var(--text-3xl)] leading-[1.1] text-ink">Privacy notice</h1>
        <div className="mt-4 space-y-1 text-sm text-muted">
          <p>Version 2026-12</p>
          <p>Applies under India’s Digital Personal Data Protection Act, 2023.</p>
        </div>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">What we collect and why</h2>
          <ul className="list-disc space-y-2 pl-6 marker:text-muted">
            <li><b className="font-semibold text-ink">Account:</b> email, optional name and a password hash, to let you sign in.</li>
            <li><b className="font-semibold text-ink">Statements you upload:</b> date, amount, balance and the bank narration of each line, only to describe and categorise your transactions and show budgets and insights to you.</li>
            <li><b className="font-semibold text-ink">Your inputs:</b> categories, rules, Quick Capture notes and budgets.</li>
            <li><b className="font-semibold text-ink">Product measurement:</b> for each upload, how many lines were labelled automatically, tagged by you or still waiting for review, and how long the Review inbox took to clear. Only counts and times: no amounts, names, narrations or notes, and nothing that links them to you, so they are kept after you delete your account.</li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">What we don’t do</h2>
          <ul className="list-disc space-y-2 pl-6 marker:text-muted">
            <li>We don’t store the uploaded file, account numbers or customer IDs; account-number patterns in narrations are masked to the last 4 digits.</li>
            <li>We don’t sell or share your data, and we don’t move money: Recall is read-only.</li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Security</h2>
          <p>Narrations, notes, rules and your descriptions are encrypted at rest with AES-256-GCM. Passwords are hashed with Argon2id. Sessions expire after 12 hours of inactivity and 7 days at most.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Optional AI suggestions</h2>
          <p>Off by default. If you turn them on, the narration text (with account numbers masked) and amount of lines we couldn’t identify are sent to Anthropic’s Claude API, which may process them outside India, to suggest a description and category. You can turn this off any time; doing so deletes stored AI suggestions.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Your rights</h2>
          <p>You can export your data (Settings, then Export CSV), correct any label, withdraw AI consent, and delete your account, which permanently erases every statement, transaction, rule, note and budget. Questions or grievances: the grievance officer listed in the deployment’s contact page.</p>
        </section>
      </main>
    </div>
  );
}
