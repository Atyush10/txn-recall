import Link from "next/link";
import { redirect } from "next/navigation";
import { currentUser } from "@/server/session";

const STEPS = [
  ["Upload your statement", "CSV export from HDFC, SBI, ICICI, Axis, Kotak or most other banks. Encrypted the moment it arrives."],
  ["We decode every line", "“UPI/DR/4345…/Q912345678/YESB” becomes “Tea stall · Food & Dining”. Swiggy, Uber, rent, SIPs, EMIs — recognised automatically."],
  ["You confirm the few we can't", "A short inbox with memory joggers. Tag one payment and every past and future payment to that payee follows."],
];

export default async function Home() {
  if (await currentUser()) redirect("/app");
  return (
    <main className="mx-auto max-w-5xl px-4 py-10 sm:py-16">
      <header className="flex items-center justify-between">
        <span className="inline-flex items-center gap-2 font-semibold">
          <span aria-hidden className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-sm text-brand-ink">R</span>Recall
        </span>
        <nav className="flex gap-2 text-sm">
          <Link href="/login" className="rounded-lg px-3 py-2 hover:bg-surface-2">Sign in</Link>
          <Link href="/signup" className="rounded-lg bg-brand px-3 py-2 font-medium text-brand-ink">Get started</Link>
        </nav>
      </header>

      <section className="mt-16 max-w-3xl">
        <p className="text-sm font-medium text-brand">Monthly bank reconciliation, done for you</p>
        <h1 className="mt-3 text-4xl font-semibold leading-tight tracking-tight sm:text-5xl">Know what every transaction was for — even 30 days later.</h1>
        <p className="mt-5 text-lg text-muted">Recall turns cryptic UPI narrations and merchant IDs into plain descriptions and categories, so tracking expenses and budgets takes minutes, not an evening.</p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link href="/signup" className="rounded-lg bg-brand px-5 py-3 font-medium text-brand-ink">Reconcile my statement</Link>
          <Link href="/privacy" className="rounded-lg border border-line bg-surface px-5 py-3 font-medium">How we protect your data</Link>
        </div>
      </section>

      <section className="mt-16 grid gap-4 sm:grid-cols-3">
        {STEPS.map(([t, d], i) => (
          <div key={t} className="rounded-2xl border border-line bg-surface p-5">
            <div className="text-sm font-semibold text-brand">Step {i + 1}</div>
            <h2 className="mt-2 font-semibold">{t}</h2>
            <p className="mt-2 text-sm text-muted">{d}</p>
          </div>
        ))}
      </section>

      <section className="mt-6 rounded-2xl border border-line bg-surface p-5 text-sm text-muted">
        🔒 Narrations and notes are encrypted at rest (AES-256-GCM). Account numbers are masked before storage. AI suggestions are off unless you turn them on. Delete your account and all data any time.
      </section>
    </main>
  );
}
