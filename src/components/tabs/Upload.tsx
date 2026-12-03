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
    if (files.length > 1) setError("One file at a time, please — uploading the first one.");
    if (files[0]) void send(files[0]);
  }

  async function remove(id: string) {
    if (!window.confirm("Delete this statement and all its transactions? Rules and notes are kept.")) return;
    await api(`/api/statements/${encodeURIComponent(id)}`, { method: "DELETE" }).catch((e) => setError(e.message));
    await onChanged();
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-semibold">Upload a statement</h1>
        <p className="text-sm text-muted">Download your statement as CSV from net banking (HDFC, SBI, ICICI, Axis, Kotak and most others). Re-uploading the same file won't create duplicates.</p>
      </div>

      <div
        onDragOver={(e) => { e.preventDefault(); setDrag(true); }}
        onDragLeave={(e) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDrag(false); }}
        onDrop={onDrop}
        className={cx("rounded-2xl border-2 border-dashed p-10 text-center transition-colors", drag ? "border-brand bg-brand-soft" : "border-line bg-surface")}
      >
        <div className="text-3xl" aria-hidden>📄</div>
        <p className="mt-2 font-medium">Drop your CSV here</p>
        <p className="text-sm text-muted">or</p>
        <input ref={input} id="file" type="file" tabIndex={-1} aria-hidden accept=".csv,text/csv,text/plain" className="sr-only" onChange={(e) => e.target.files?.[0] && send(e.target.files[0])} />
        <Button className="mt-2" onClick={() => input.current?.click()} disabled={busy}>{busy ? "Processing…" : "Choose file"}</Button>
        <p className="mt-3 text-xs text-muted">Max 5 MB · processed on our server and encrypted at rest · the file itself is not kept</p>
      </div>

      {error && <Alert kind="error">{error}</Alert>}
      {result && (
        <Alert kind="success">
          <b>{result.bank}</b>: {result.added} new transaction{result.added === 1 ? "" : "s"} added{result.duplicates ? `, ${result.duplicates} already here` : ""}.
          {result.warnings.map((w) => <span key={w} className="block text-xs">{w}</span>)}
          {result.added > 0 && <Button size="sm" className="mt-2" onClick={onDone}>Review what we couldn't identify →</Button>}
        </Alert>
      )}

      <Card>
        <h2 className="font-semibold">Your statements</h2>
        <ul className="mt-3 divide-y divide-line text-sm">
          {statements.map((s) => (
            <li key={s.id} className="flex flex-wrap items-center gap-3 py-2.5">
              <span className="font-medium">{s.bank}</span>
              <span className="text-muted">{s.periodStart} → {s.periodEnd}</span>
              <span className="text-muted">{s.addedCount} transactions</span>
              <span className="min-w-0 flex-1 truncate text-xs text-muted">{s.fileName}</span>
              <Button size="sm" variant="ghost" onClick={() => remove(s.id)} aria-label={`Delete statement ${s.fileName}`}>Delete</Button>
            </li>
          ))}
          {!statements.length && <li className="py-6 text-center text-muted">Nothing uploaded yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
