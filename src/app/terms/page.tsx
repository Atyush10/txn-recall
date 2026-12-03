import Link from "next/link";

export const metadata = { title: "Terms of Use — Recall" };

export default function Terms() {
  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10 text-sm leading-6">
      <Link href="/" className="text-brand underline">← Recall</Link>
      <p className="rounded-lg bg-warn-soft px-3 py-2 font-semibold text-warn">
        Draft — needs legal review before launch
      </p>
      <h1 className="text-2xl font-semibold">Terms of Use</h1>
      <p className="text-muted">Version 2026-12 · Please read these together with our <Link href="/privacy" className="text-brand underline">privacy notice</Link>.</p>

      <h2 className="text-lg font-semibold">Who can use Recall</h2>
      <p>You must be 18 or older and able to enter a binding contract under Indian law. By creating an account you confirm this.</p>

      <h2 className="text-lg font-semibold">What Recall is, and isn't</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Recall reads bank statements you upload and helps you describe, categorise and review your own transactions.</li>
        <li>It is read-only. It never connects to your bank account and can't move money.</li>
        <li>Everything Recall shows, including budgets and insights, is for information only. It is not financial, investment, tax or legal advice. Talk to a qualified professional before making decisions based on it.</li>
      </ul>

      <h2 className="text-lg font-semibold">Your responsibilities</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li>Only upload statements for bank accounts that are yours, or that you are legally allowed to share.</li>
        <li>Keep your password private and tell us through the <Link href="/contact" className="text-brand underline">contact page</Link> if you think someone else has used your account.</li>
        <li>Check important figures against your bank&apos;s own statement. Your bank&apos;s records are the source of truth.</li>
      </ul>

      <h2 className="text-lg font-semibold">Acceptable use</h2>
      <p>You agree not to:</p>
      <ul className="list-disc space-y-1 pl-5">
        <li>upload someone else&apos;s statement without their permission, or upload malware or files that aren&apos;t statements;</li>
        <li>try to access another user&apos;s data, probe or overload the service, or get around rate limits or security controls;</li>
        <li>scrape, resell or copy the service, or use it for anything unlawful.</li>
      </ul>
      <p>We may suspend or close accounts that break these rules.</p>

      <h2 className="text-lg font-semibold">Automatic categorisation can be wrong</h2>
      <p>Recall decodes bank narrations and guesses who you paid and why. Many lines, especially small UPI payments, can&apos;t be identified from a statement alone. Each line shows a confidence level and the reason for its label. You can correct any label, and your edits always take priority.</p>

      <h2 className="text-lg font-semibold">Optional AI suggestions</h2>
      <p>AI suggestions are off by default. If you turn them on, the narration (with account numbers masked) and amount of lines we couldn&apos;t identify are sent to Anthropic&apos;s Claude API, which may process them outside India. AI results are suggestions only and are never shown as high confidence. You can turn this off at any time in Settings, which also deletes stored AI suggestions.</p>

      <h2 className="text-lg font-semibold">Deleting your data or account</h2>
      <p>You can delete all your transactions, or your whole account, from Settings. Deleting your account permanently erases your statements, transactions, rules, notes and budgets and signs you out everywhere. Backups age out within 30 days. We can&apos;t recover deleted data.</p>

      <h2 className="text-lg font-semibold">Availability and changes to the service</h2>
      <p>We work to keep Recall available and secure, but we don&apos;t promise it will always be available or error-free. We may change, add or remove features.</p>

      <h2 className="text-lg font-semibold">Limitation of liability</h2>
      <p>Recall is provided &quot;as is&quot;. To the extent the law allows, we are not liable for indirect or consequential losses, or for decisions you make based on information in Recall. Nothing in these terms limits any rights you have that can&apos;t be limited by law.</p>

      <h2 className="text-lg font-semibold">Changes to these terms</h2>
      <p>We may update these terms. We&apos;ll change the version above and, for significant changes, tell you in the app or by email before they take effect. If you keep using Recall after that, the new terms apply. If you don&apos;t agree, you can delete your account.</p>

      <h2 className="text-lg font-semibold">Governing law</h2>
      <p>These terms are governed by the laws of India. Courts in India have jurisdiction over any dispute.</p>

      <h2 className="text-lg font-semibold">Contact</h2>
      <p>Questions, complaints or grievances: see the <Link href="/contact" className="text-brand underline">contact page</Link>.</p>
    </main>
  );
}
