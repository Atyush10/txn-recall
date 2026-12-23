import Link from "next/link";
import { Logo } from "@/components/ui";

export const metadata = { title: "Contact and grievances: Recall" };
export const dynamic = "force-dynamic";


function clean(v: string | undefined): string | undefined {
  const s = v?.trim();
  return s ? s : undefined;
}

function Mail({ address, missing }: { address?: string; missing: string }) {
  if (!address) return <span className="text-muted">{missing}</span>;
  return <a href={`mailto:${address}`} className="[overflow-wrap:break-word] text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">{address}</a>;
}

export default function Contact() {
  const officerName = clean(process.env.GRIEVANCE_OFFICER_NAME);
  const officerEmail = clean(process.env.GRIEVANCE_OFFICER_EMAIL);
  const supportEmail = clean(process.env.SUPPORT_EMAIL);

  return (
    <div className="min-h-dvh">
      <header className="mx-auto box-content max-w-[34rem] px-4 sm:px-6 flex items-center py-4">
        <Link href="/" aria-label="Recall home" className="inline-flex min-h-11 items-center active:opacity-80 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">
          <Logo />
        </Link>
      </header>
      <main className="mx-auto box-content max-w-[34rem] px-4 sm:px-6 pb-24 pt-10 text-base leading-[1.7] text-ink-2">
        <h1 className="text-[length:var(--text-3xl)] leading-[1.1] text-ink">Contact and grievances</h1>
        <div className="mt-4 space-y-1 text-sm text-muted">
          <p>Version 2026-12</p>
          <p>Under India’s Digital Personal Data Protection Act, 2023.</p>
          <p>See also our <Link href="/privacy" className="text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">privacy notice</Link> and <Link href="/terms" className="text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">terms of use</Link>.</p>
        </div>
        <p role="note" className="mt-6 inline-flex rounded-[var(--radius-pill)] border border-warn px-3 py-1 text-sm font-medium text-warn">
          Draft, pending legal review before launch
        </p>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">General support</h2>
          <p>For help with uploads, categories or your account: <Mail address={supportEmail} missing="Not configured" /></p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Grievance Officer</h2>
          <ul className="list-disc space-y-2 pl-6 marker:text-muted">
            <li><b className="font-semibold text-ink">Name:</b> {officerName ?? <span className="text-muted">To be appointed</span>}</li>
            <li><b className="font-semibold text-ink">Email:</b> <Mail address={officerEmail} missing="To be appointed" /></li>
          </ul>
          <p>Contact the Grievance Officer about how we handle your personal data, or if you’re unhappy with a reply from support.</p>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">Your rights and how to use them</h2>
          <ul className="list-disc space-y-2 pl-6 marker:text-muted">
            <li><b className="font-semibold text-ink">Access and export:</b> see all your transactions in the app, or download them from Settings, then Export CSV. Email us for a summary of the personal data we hold about you.</li>
            <li><b className="font-semibold text-ink">Correction:</b> edit any description or category in the app. To correct your account details, email us.</li>
            <li><b className="font-semibold text-ink">Erasure:</b> delete all your transactions, or your whole account, from Settings. Deleting your account erases everything immediately; backups age out within 30 days.</li>
            <li><b className="font-semibold text-ink">Withdraw consent:</b> turn off AI suggestions in Settings at any time (this deletes stored AI suggestions). To withdraw consent to all processing, delete your account.</li>
            <li><b className="font-semibold text-ink">Nominate:</b> you can nominate someone to exercise these rights for you if you die or become unable to. Email the Grievance Officer with the nominee’s name and contact details.</li>
          </ul>
        </section>

        <section className="mt-10 space-y-3">
          <h2 className="text-[length:var(--text-lg)] leading-[1.3] text-ink [overflow-wrap:break-word] min-w-0">How to raise a grievance</h2>
          <ol className="list-decimal space-y-2 pl-6 marker:text-muted">
            <li>Email the Grievance Officer from the address you use to sign in to Recall, so we can confirm it’s you.</li>
            <li>Say what happened, which right you want to use, and roughly when. Don’t send passwords, full account numbers or statement files.</li>
            <li>We aim to acknowledge within 48 hours and resolve within 30 days.</li>
            <li>If you aren’t satisfied with our response, you may complain to the Data Protection Board of India.</li>
          </ol>
        </section>
      </main>
    </div>
  );
}
