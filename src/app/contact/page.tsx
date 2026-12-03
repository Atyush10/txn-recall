import Link from "next/link";

export const metadata = { title: "Contact and grievances — Recall" };
export const dynamic = "force-dynamic";

function clean(v: string | undefined): string | undefined {
  const s = v?.trim();
  return s ? s : undefined;
}

function Mail({ address, missing }: { address?: string; missing: string }) {
  if (!address) return <span className="text-muted">{missing}</span>;
  return <a href={`mailto:${address}`} className="text-brand underline">{address}</a>;
}

export default function Contact() {
  const officerName = clean(process.env.GRIEVANCE_OFFICER_NAME);
  const officerEmail = clean(process.env.GRIEVANCE_OFFICER_EMAIL);
  const supportEmail = clean(process.env.SUPPORT_EMAIL);

  return (
    <main className="mx-auto max-w-2xl space-y-6 px-4 py-10 text-sm leading-6">
      <Link href="/" className="text-brand underline">← Recall</Link>
      <p className="rounded-lg bg-warn-soft px-3 py-2 font-semibold text-warn">
        Draft — pending legal review before launch
      </p>
      <h1 className="text-2xl font-semibold">Contact and grievances</h1>
      <p className="text-muted">Version 2026-12 · Under India&apos;s Digital Personal Data Protection Act, 2023.</p>

      <h2 className="text-lg font-semibold">General support</h2>
      <p>For help with uploads, categories or your account: <Mail address={supportEmail} missing="Not configured" /></p>

      <h2 className="text-lg font-semibold">Grievance Officer</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li><b>Name:</b> {officerName ?? <span className="text-muted">To be appointed</span>}</li>
        <li><b>Email:</b> <Mail address={officerEmail} missing="To be appointed" /></li>
      </ul>
      <p>Contact the Grievance Officer about how we handle your personal data, or if you&apos;re unhappy with a reply from support.</p>

      <h2 className="text-lg font-semibold">Your rights and how to use them</h2>
      <ul className="list-disc space-y-1 pl-5">
        <li><b>Access and export:</b> see all your transactions in the app, or download them from Settings → Export CSV. Email us for a summary of the personal data we hold about you.</li>
        <li><b>Correction:</b> edit any description or category in the app. To correct your account details, email us.</li>
        <li><b>Erasure:</b> delete all your transactions, or your whole account, from Settings. Deleting your account erases everything immediately; backups age out within 30 days.</li>
        <li><b>Withdraw consent:</b> turn off AI suggestions in Settings at any time (this deletes stored AI suggestions). To withdraw consent to all processing, delete your account.</li>
        <li><b>Nominate:</b> you can nominate someone to exercise these rights for you if you die or become unable to. Email the Grievance Officer with the nominee&apos;s name and contact details.</li>
      </ul>

      <h2 className="text-lg font-semibold">How to raise a grievance</h2>
      <ol className="list-decimal space-y-1 pl-5">
        <li>Email the Grievance Officer from the address you use to sign in to Recall, so we can confirm it&apos;s you.</li>
        <li>Say what happened, which right you want to use, and roughly when. Don&apos;t send passwords, full account numbers or statement files.</li>
        <li>We aim to acknowledge within 48 hours and resolve within 30 days.</li>
        <li>If you aren&apos;t satisfied with our response, you may complain to the Data Protection Board of India.</li>
      </ol>

      <p>See also our <Link href="/privacy" className="text-brand underline">privacy notice</Link> and <Link href="/terms" className="text-brand underline">terms of use</Link>.</p>
    </main>
  );
}
