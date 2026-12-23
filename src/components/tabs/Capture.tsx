"use client";
import { useMemo, useState, type FormEvent } from "react";
import { api } from "@/lib/client/api";
import { CATEGORIES, type Category, type Enriched, type QuickNote } from "@/lib/types";
import { Alert, Button, Card, Field, Input, Select, inr } from "../ui";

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
    <div className="space-y-6">
      <div>
        <h1 className="max-w-none text-2xl font-medium">Quick Capture</h1>
        <p className="mt-2 max-w-[60ch] text-sm text-muted">Just paid ₹40 at a tea stall? Note it in 3 seconds. When the statement arrives we match it by amount and date (±2 days), so you never have to remember.</p>
      </div>
      <div className="grid items-start gap-6 lg:grid-cols-5">
        <Card className="space-y-4 lg:col-span-2">
          {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}
          <form onSubmit={add} className="space-y-4">
            <Field id="amt" label="Amount (₹)">
              <Input id="amt" inputMode="decimal" type="number" min="1" step="0.01" max="10000000" value={amount} onChange={(e) => setAmount(e.target.value)} required autoFocus className="tabular" />
            </Field>
            <Field id="note" label="What for?">
              <Input id="note" value={note} onChange={(e) => setNote(e.target.value)} maxLength={120} placeholder="Chai with Ravi" required />
            </Field>
            <div className="grid grid-cols-2 gap-3">
              <Field id="date" label="Date">
                <Input id="date" type="date" value={date} max={today()} onChange={(e) => setDate(e.target.value)} required />
              </Field>
              <Field id="ncat" label="Category">
                <Select id="ncat" wrapperClassName="w-full" value={category} onChange={(e) => setCategory(e.target.value as Category | "")}>
                  <option value="">Auto</option>
                  {CATEGORIES.map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </Select>
              </Field>
            </div>
            <Button type="submit" className="w-full" disabled={busy} aria-busy={busy || undefined}>
              {busy ? "Saving…" : "Save note"}
            </Button>
          </form>
          <p className="text-sm text-muted">Tip: add this page to your phone’s home screen for one-tap capture.</p>
        </Card>

        <Card className="lg:col-span-3">
          <h2 className="max-w-none text-lg font-medium">Your notes</h2>
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {notes.map((n) => {
              const t = matched.get(n.id);
              return (
                <li key={n.id} className="flex items-center gap-3 py-3 text-sm">
                  <div className="min-w-0 flex-1">
                    <div className="truncate">{n.note}</div>
                    <div className="mt-1 flex flex-wrap gap-x-3 text-muted">
                      <span className="tabular">{n.date}</span>
                      {n.category && <span>{n.category}</span>}
                    </div>
                  </div>
                  <div className="shrink-0 text-right">
                    <div className="tabular">{inr(n.amount)}</div>
                    <div className={t ? "mt-1 text-good" : "mt-1 text-warn"}>{t ? "matched" : "waiting"}</div>
                  </div>
                  <Button size="sm" variant="ghost" className="px-3" onClick={() => remove(n.id)} aria-label={`Delete note ${n.note}`}>
                    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round">
                      <path d="M4 4l8 8M12 4l-8 8" />
                    </svg>
                  </Button>
                </li>
              );
            })}
            {!notes.length && <li className="py-10 text-center text-sm text-muted">No notes yet.</li>}
          </ul>
        </Card>
      </div>
    </div>
  );
}
