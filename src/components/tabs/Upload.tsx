"use client";
import { useRef, useState, type DragEvent } from "react";
import { api } from "@/lib/client/api";
import { Alert, Button, Card, cx } from "../ui";

export interface StatementRow {
  id: string;
  bank: string;
  fileName: string;
  periodStart: string;
  periodEnd: string;
  rowCount: number;
  addedCount: number;
  uploadedAt: string;
}

interface UploadResult {
  bank: string;
  added: number;
  duplicates: number;
  warnings: string[];
}

function day(iso: string, withYear: boolean) {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", ...(withYear ? { year: "numeric" } : {}), timeZone: "UTC" });
}

/** "1 Oct to 30 Oct 2026"; the year appears once unless the period crosses one. */
function period(start: string, end: string) {
  const sameYear = start.slice(0, 4) === end.slice(0, 4);
  return `${day(start, !sameYear)} to ${day(end, true)}`;
}

export function Upload({ statements, onChanged, onDone }: { statements: StatementRow[]; onChanged: () => Promise<void>; onDone: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [drag, setDrag] = useState(false);
  const [result, setResult] = useState<UploadResult | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function send(file: File) {
    if (!/\.(csv|txt)$/i.test(file.name)) return setError("Please upload the CSV export of your statement (PDF and Excel aren't supported yet).");
    if (file.size > 5 * 1024 * 1024) return setError("File is larger than 5 MB");
    setBusy(true);
    setError(null);
    setResult(null);
    const fd = new FormData();
    fd.append("file", file);
    try {
      const r = await api<UploadResult>("/api/statements", { method: "POST", body: fd });
      setResult(r);
      await onChanged();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (input.current) input.current.value = "";
    }
  }

  function onDrop(e: DragEvent) {
    e.preventDefault();
    setDrag(false);
    const files = e.dataTransfer.files;
    if (files.length > 1) setError("One file at a time, please. Uploading the first one.");
    if (files[0]) void send(files[0]);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this statement and all its transactions? Rules and notes are kept.")) return;
    await api(`/api/statements/${encodeURIComponent(id)}`, { method: "DELETE" }).catch((e) => setError(e.message));
    await onChanged();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="max-w-none text-2xl font-medium">Upload a statement</h1>
        <p className="mt-2 max-w-2xl text-sm text-muted">Download your statement as CSV from net banking (HDFC, SBI, ICICI, Axis, Kotak and most others). Re-uploading the same file won’t create duplicates.</p>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false); }}
        onDrop={onDrop}
        className={cx("rounded-[var(--radius-card)] border border-dashed px-6 py-10 text-center transition-colors duration-200", drag ? "border-brand bg-brand-soft" : "border-muted bg-surface")}
      >
        <svg aria-hidden viewBox="0 0 24 24" className="mx-auto h-6 w-6 text-muted" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
          <path d="M14 3v5h5M12 17v-6M9.5 13.5L12 11l2.5 2.5" />
        </svg>
        <p className="mt-3 font-medium">Drop your CSV here</p>
        <p className="text-sm text-muted">or</p>
        <input ref={input} id="file" type="file" tabIndex={-1} aria-hidden accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
        <Button className="mt-2" variant={result && result.added > 0 ? "secondary" : "primary"} onClick={() => input.current?.click()} disabled={busy} aria-busy={busy || undefined}>{busy ? "Processing…" : "Choose file"}</Button>
        <ul className="mx-auto mt-6 flex flex-col gap-1 text-sm text-muted sm:flex-row sm:justify-center sm:gap-0 sm:divide-x sm:divide-line sm:whitespace-nowrap">
          <li className="sm:px-3">Max 5 MB</li>
          <li className="sm:px-3">Processed on our server and encrypted at rest</li>
          <li className="sm:px-3">The file itself is not kept</li>
        </ul>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {result && (
        <Alert kind="success">
          <b className="font-medium">{result.bank}</b>: {result.added} new transaction{result.added === 1 ? "" : "s"} added{result.duplicates ? `, ${result.duplicates} already here` : ""}.
          {result.warnings.map((w) => <span key={w} className="mt-1 block text-sm text-ink-2">{w}</span>)}
          {result.added > 0 && <div className="mt-3"><Button size="sm" onClick={onDone}>Review what we couldn’t identify</Button></div>}
        </Alert>
      )}

      <Card>
        <h2 className="max-w-none text-lg font-medium">Your statements</h2>
        <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
          {statements.map((s) => (
            <li key={s.id} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-4 gap-y-1 py-3 sm:grid-cols-[8rem_minmax(0,1fr)_9rem_auto]">
              <div className="min-w-0 sm:contents">
                <span className="block font-medium">{s.bank}</span>
                <span className="block min-w-0">
                  <span className="block text-ink-2 tabular">{period(s.periodStart, s.periodEnd)}</span>
                  <span className="block truncate text-muted">{s.fileName}</span>
                </span>
                <span className="block text-muted tabular">{s.addedCount} transactions</span>
              </div>
              <Button size="sm" variant="ghost" onClick={() => remove(s.id)} aria-label={`Delete statement ${s.fileName}`}>Delete</Button>
            </li>
          ))}
          {!statements.length && <li className="py-10 text-center text-muted">Nothing uploaded yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
