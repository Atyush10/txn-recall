import Link from "next/link";

export const metadata = { title: "Privacy notice — Recall" };

export default function Privacy() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10 text-sm leading-6">
      <Link href="/" className="text-brand underline">← Recall</Link>
      <h1 className="text-2xl font-semibold">Privacy notice</h1>
      <p className="text-muted">Version 2026-12 · Applies under India's Digital Personal Data Protection Act, 2023.</p>
      <h2 className="text-lg font-semibold">What we collect and why</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li><b>Account:</b> email, optional name and a password hash, to let you sign in.</li>
        <li><b>Statements you upload:</b> date, amount, balance and the bank narration of each line, only to describe and categorise your transactions and show budgets and insights to you.</li>
        <li><b>Your inputs:</b> categories, rules, Quick Capture notes and budgets.</li>
      </ul>
      <h2 className="text-lg font-semibold">What we don't do</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>We don't store the uploaded file, account numbers or customer IDs; account-number patterns in narrations are masked to the last 4 digits.</li>
        <li>We don't sell or share your data, and we don't move money — Recall is read-only.</li>
      </ul>
      <h2 className="text-lg font-semibold">Security</h2>
      <p>Narrations, notes, rules and your descriptions are encrypted at rest with AES-256-GCM. Passwords are hashed with Argon2id. Sessions expire after 12 hours of inactivity and 7 days at most.</p>
      <h2 className="text-lg font-semibold">Optional AI suggestions</h2>
      <p>Off by default. If you turn them on, the narration text (with account numbers masked) and amount of lines we couldn't identify are sent to Anthropic's Claude API, which may process them outside India, to suggest a description and category. You can turn this off any time; doing so deletes stored AI suggestions.</p>
      <h2 className="text-lg font-semibold">Your rights</h2>
      <p>You can export your data (Settings → Export CSV), correct any label, withdraw AI consent, and delete your account, which permanently erases every statement, transaction, rule, note and budget. Questions or grievances: the grievance officer listed in the deployment's contact page.</p>
    </main>
  );
}
