"use client";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { api } from "@/lib/client/api";
import { CATEGORIES, type Category, type Enriched } from "@/lib/types";
import { memoryJoggers, type JoggerIndex } from "@/lib/engine/insights";
import { Alert, Button, CategoryBadge, Field, Input, inr } from "./ui";

export function EditTxnDialog({ txn, all, index, onClose, onSaved }: { txn: Enriched; all: Enriched[]; index: JoggerIndex; onClose: () => void; onSaved: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const samePayee = all.filter((t) => t.payeeKey === txn.payeeKey).length;
  const [description, setDescription] = useState(txn.description);
  const [category, setCategory] = useState<Category>(txn.category);
  const [applyToPayee, setApplyToPayee] = useState(samePayee > 1);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const d = ref.current;
    d?.showModal();
    return () => {
      if (d?.open) {
        d.onclose = null;
        d.close();
      }
    };
  }, []);

  async function save(e: FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      await api(`/api/transactions/${encodeURIComponent(txn.id)}`, { method: "PATCH", json: { description: description.trim(), category, applyToPayee } });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't save");
      setBusy(false);
    }
  }

  async function reset() {
    setBusy(true);
    try {
      await api(`/api/transactions/${encodeURIComponent(txn.id)}`, { method: "DELETE" });
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't reset");
      setBusy(false);
    }
  }

  return (
    <dialog ref={ref} onClose={onClose} onClick={(e) => e.target === e.currentTarget && onClose()} aria-labelledby="edit-title" className="m-auto max-h-[calc(100dvh-2rem)] w-[min(32rem,calc(100vw-2rem))] overflow-y-auto rounded-2xl border border-line bg-surface p-0 text-ink backdrop:bg-black/40">
      <form onSubmit={save} className="space-y-4 p-5">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="edit-title" className="font-semibold">Label this transaction</h2>
            <p className="mt-0.5 text-sm text-muted">{txn.date} · <span className={txn.amount < 0 ? "" : "text-good"}>{inr(txn.amount, { sign: true })}</span></p>
          </div>
          <CategoryBadge category={txn.category} />
        </div>
        <p className="break-all rounded-lg bg-surface-2 px-3 py-2 font-mono text-xs text-muted">{txn.narration}</p>
        <ul className="space-y-1 text-sm text-muted">
          {memoryJoggers(txn, index).map((j, i) => (
            <li key={i}>💭 {j.text}</li>
          ))}
        </ul>
        {error && <Alert kind="error">{error}</Alert>}
        <Field id="desc" label="What was it?">
          <Input id="desc" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={80} required autoFocus />
        </Field>
        <Field id="cat" label="Category">
          <select id="cat" value={category} onChange={(e) => setCategory(e.target.value as Category)} className="h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm">
            {CATEGORIES.map((c) => (
              <option key={c}>{c}</option>
            ))}
          </select>
        </Field>
        <label className="flex items-start gap-2 text-sm">
          <input type="checkbox" checked={applyToPayee} onChange={(e) => setApplyToPayee(e.target.checked)} className="mt-1" />
          <span>
            Remember for every payment to <b className="break-all">{txn.payeeLabel}</b>
            <span className="block text-xs text-muted">{samePayee > 1 ? `Updates ${samePayee} transactions now, and future uploads.` : "Applies to future uploads too."}</span>
          </span>
        </label>
        <div className="flex flex-wrap justify-between gap-2 pt-1">
          {txn.source === "user" ? <Button type="button" variant="ghost" onClick={reset} disabled={busy}>Undo my edit</Button> : <span />}
          <div className="flex gap-2">
            <Button type="button" variant="secondary" onClick={onClose}>Cancel</Button>
            <Button type="submit" disabled={busy || !description.trim()}>{busy ? "Saving…" : "Save"}</Button>
          </div>
        </div>
      </form>
    </dialog>
  );
}
