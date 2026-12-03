"use client";
import { useMemo, useState, type FormEvent } from "react";
import { api } from "@/lib/client/api";
import { CATEGORIES, type Category, type Enriched, type QuickNote } from "@/lib/types";
import { Alert, Button, Card, Field, Input, inr } from "../ui";

const today = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

export function Capture({ notes, txns, onChanged }: { notes: QuickNote[]; txns: Enriched[]; onChanged: () => Promise<void> }) {
  const [amount, setAmount] = useState("");
  const [note, setNote] = useState("");
  const [date, setDate] = useState(today());
  const [category, setCategory] = useState<Category | "">("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);

  // The server's one-to-one amount + date matcher is the source of truth
  const matched = useMemo(() => new Map(txns.filter((t) => t.noteId).map((t) => [t.noteId!, t] as const)), [txns]);

  async function add(e: FormEvent) {
    e.preventDefault();
    const a = Number(amount);
    if (!Number.isFinite(a) || a <= 0) return setMsg({ kind: "error", text: "Enter the amount you paid" });
    setBusy(true);
    setMsg(null);
    try {
      await api("/api/notes", { method: "POST", json: { date, amount: a, note: note.trim(), ...(category ? { category } : {}) } });
      setAmount("");
      setNote("");
      setCategory("");
      await onChanged();
      setMsg({ kind: "success", text: "Noted. It'll be matched when your statement arrives." });
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Couldn't save" });
    } finally {
      setBusy(false);
    }
  }

  async function remove(id: string) {
    try {
      await api(`/api/notes/${encodeURIComponent(id)}`, { method: "DELETE" });
      await onChanged();
    } catch (err) {
      setMsg({ kind: "error", text: err instanceof Error ? err.message : "Couldn't delete" });
    }
  }

  return (
    <div className="grid gap-5 lg:grid-cols-5">
      <Card className="space-y-4 lg:col-span-2">
        <div>
          <h1 className="text-xl font-semibold">Quick Capture</h1>
          <p className="mt-1 text-sm text-muted">Just paid ₹40 at a tea stall? Note it in 3 seconds. When the statement arrives we match it by amount and date (±2 days), so you never have to remember.</p>
        </div>
        {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
        <form onSubmit={add} className="space-y-3">
          <Field id="amt" label="Amount (₹)">
            <Input id="amt" inputMode="decimal" type="number" min="1" step="0.01" max="10000000" value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus />
          </Field>
          <Field id="note" label="What for?">
            <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Chai with Ravi" required />
          </Field>
          <div className="grid grid-cols-2 gap-3">
            <Field id="date" label="Date">
              <Input id="date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} required />
            </Field>
            <Field id="ncat" label="Category">
              <select id="ncat" value={category} onChange={(e) => setCategory(e.target.value as Category | "")} className="h-10 w-full rounded-lg border border-line bg-surface px-2 text-sm">
                <option value="">Auto</option>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </Field>
          </div>
          <Button type="submit" className="w-full" disabled={busy}>{busy ? "Saving…" : "Save note"}</Button>
        </form>
        <p className="text-xs text-muted">Tip: add this page to your phone's home screen for one-tap capture.</p>
      </Card>

      <Card className="lg:col-span-3">
        <h2 className="font-semibold">Your notes</h2>
        <ul className="mt-3 divide-y divide-line">
          {notes.map((n) => {
            const t = matched.get(n.id);
            return (
              <li key={n.id} className="flex items-center gap-3 py-2.5 text-sm">
                <span className="w-24 shrink-0 text-muted tabular">{n.date}</span>
                <span className="min-w-0 flex-1 truncate">{n.note}{n.category && <span className="text-muted"> · {n.category}</span>}</span>
                <span className="tabular">{inr(n.amount)}</span>
                <span className={t ? "text-xs text-good" : "text-xs text-muted"}>{t ? "✓ matched" : "waiting"}</span>
                <Button size="sm" variant="ghost" onClick={() => remove(n.id)} aria-label={`Delete note ${n.note}`}><span aria-hidden>✕</span></Button>
              </li>
            );
          })}
          {!notes.length && <li className="py-8 text-center text-sm text-muted">No notes yet.</li>}
        </ul>
      </Card>
    </div>
  );
}
