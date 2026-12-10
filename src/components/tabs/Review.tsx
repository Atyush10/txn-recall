"use client";
import { useMemo, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { CATEGORIES, type Category, type Enriched } from "@/lib/types";
import { memoryJoggers, type JoggerIndex } from "@/lib/engine/insights";
import { needsReview } from "@/lib/engine/enrich";
import { Alert, Button, Card, CategoryBadge, ConfidenceLabel, Input, Select, cx, inr } from "../ui";

function Check() {
  return (
    <svg aria-hidden viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round">
      <path d="M3.5 8.5l3 3 6-7" />
    </svg>
  );
}

const QUICK_LABEL: Partial<Record<Category, string>> = {
  "Food & Dining": "Local food / snacks",
  Groceries: "Local groceries",
  Transport: "Local transport",
  Shopping: "Local shopping",
  "Personal Care": "Local personal care",
  Health: "Local medical",
};

export function Review({ txns, index, onEdit, onChanged, otherMonths }: { txns: Enriched[]; all: Enriched[]; index: JoggerIndex; onEdit: (t: Enriched) => void; onChanged: () => Promise<void>; otherMonths: number }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const queue = useMemo(() => txns.filter(needsReview).sort((a, b) => a.confidence.localeCompare(b.confidence) || a.amount - b.amount), [txns]);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busyId, setBusyId] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [bulkDesc, setBulkDesc] = useState("");
  const [bulkCat, setBulkCat] = useState<Category>("Food & Dining");

  // Group repeated payees so one decision can label many lines
  const repeats = useMemo(() => {
    const m = new Map<string, number>();
    for (const t of queue) m.set(t.payeeKey, (m.get(t.payeeKey) ?? 0) + 1);
    return m;
  }, [queue]);

  async function quick(t: Enriched, category: Category, description = t.description) {
    setBusyId(t.id);
    setMsg(null);
    try {
      const applyToPayee = (repeats.get(t.payeeKey) ?? 1) > 1 || t.source === "p2p";
      await api(`/api/transactions/${encodeURIComponent(t.id)}`, {
        method: "PATCH",
        json: { description: /^Local shop \(.*\)$/.test(description) && QUICK_LABEL[category] ? QUICK_LABEL[category]! : description, category, applyToPayee },
      });
      await onChanged();
      headingRef.current?.focus();
      setMsg({ kind: "success", text: applyToPayee ? `Saved. ${repeats.get(t.payeeKey) ?? 1} payment(s) to this payee updated, and future ones will be too.` : "Saved." });
    } catch (e) {
      setMsg({ kind: "error", text: e instanceof Error ? e.message : "Couldn't save" });
    } finally {
      setBusyId(null);
    }
  }

  async function bulk() {
    if (!selected.size || !bulkDesc.trim()) return;
    setMsg(null);
    try {
      const r = await api<{ updated: number }>("/api/transactions/bulk", { method: "POST", json: { ids: [...selected], description: bulkDesc.trim(), category: bulkCat } });
      setSelected(new Set());
      setBulkDesc("");
      await onChanged();
      headingRef.current?.focus();
      setMsg({ kind: "success", text: `Labelled ${r.updated} transactions.` });
    } catch (e) {
      setMsg({ kind: "error", text: e instanceof Error ? e.message : "Couldn't save" });
    }
  }

  const toggle = (id: string) => setSelected((s) => {
    const n = new Set(s);
    if (n.has(id)) n.delete(id);
    else n.add(id);
    return n;
  });

  if (!queue.length) {
    return (
      <Card className="px-6 py-16 text-center">
        <h1 className="mx-auto text-xl font-medium">All caught up</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Every transaction this month is identified.{otherMonths > 0 && ` ${otherMonths} still need a look in other months. Switch month at the top.`}</p>
      </Card>
    );
  }

  const smallUnknown = queue.filter((t) => t.confidence === "low" && t.amount < 0 && -t.amount <= 200);

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 ref={headingRef} tabIndex={-1} className="max-w-none text-2xl font-medium focus:outline-none">Review</h1>
        <p className="mt-2 text-sm text-muted">{queue.length} {queue.length === 1 ? "transaction needs" : "transactions need"} a quick look this month{otherMonths > 0 && `, and ${otherMonths} in other months (switch month at the top)`}. Tap a category to confirm. Payees you pay often are remembered.</p>
      </div>
      <div aria-live="polite" role="status">{msg?.kind === "success" && <Alert kind="success">{msg.text}</Alert>}</div>
      {msg?.kind === "error" && <Alert kind="error">{msg.text}</Alert>}

      <div className="space-y-3 border-y border-line py-3">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span className="text-muted"><b className="font-medium text-ink tabular">{selected.size}</b> selected</span>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="secondary" onClick={() => setSelected(new Set(smallUnknown.map((t) => t.id)))} disabled={!smallUnknown.length}>
              Select all small unknowns ({smallUnknown.length})
            </Button>
            {selected.size > 0 && <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Clear</Button>}
          </div>
        </div>
        {selected.size > 0 && (
          <div className="flex flex-wrap gap-2">
            <label className="min-w-48 flex-1">
              <span className="sr-only">Description for selected</span>
              <Input name="bulkDescription" placeholder="e.g. Tea & snacks" value={bulkDesc} onChange={(e) => setBulkDesc(e.target.value)} maxLength={80} />
            </label>
            <label>
              <span className="sr-only">Category for selected</span>
              <Select name="bulkCategory" value={bulkCat} onChange={(e) => setBulkCat(e.target.value as Category)}>
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </Select>
            </label>
            <Button onClick={bulk} disabled={!bulkDesc.trim()}>Label {selected.size}</Button>
          </div>
        )}
      </div>

      <ul className="space-y-4">
        {queue.map((t) => {
          const joggers = memoryJoggers(t, index);
          const weekday = joggers.find((j) => j.kind === "weekday")?.text;
          const n = repeats.get(t.payeeKey) ?? 1;
          return (
            <li key={t.id}>
              <Card className={cx("p-4 sm:p-6", selected.has(t.id) && "outline-2 -outline-offset-1 outline-brand")}>
                <div className="flex gap-3">
                  <label className="-m-3 grid h-11 w-11 shrink-0 cursor-pointer place-items-center"><input type="checkbox" name="select" value={t.id} aria-label={`Select ${t.description} on ${t.date}`} checked={selected.has(t.id)} onChange={() => toggle(t.id)} className="h-5 w-5 accent-[var(--color-accent)]" /></label>
                  <div className="min-w-0 flex-1 space-y-4">
                    <div className="flex items-start justify-between gap-4">
                      <div className="min-w-0">
                        <div className="text-base font-medium break-words">{t.description}</div>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                          <span className="tabular">{weekday ?? t.date}</span>
                          <CategoryBadge category={t.category} />
                          {n > 1 && <span className="tabular">{n}× this month</span>}
                        </div>
                      </div>
                      <div className="shrink-0 text-lg font-medium text-ink tabular">{inr(t.amount, { sign: true })}</div>
                    </div>
                    <p className="text-sm text-ink-2">
                      <ConfidenceLabel confidence={t.confidence} />
                      <span className="mx-2 inline-block h-3 w-px translate-y-px bg-line align-baseline" aria-hidden />
                      {t.reason}
                    </p>
                    {joggers.some((j) => j.kind !== "weekday") && (
                      <ul className="space-y-1 border-l border-line pl-3 text-sm text-muted">
                        {joggers.filter((j) => j.kind !== "weekday").map((j, i) => <li key={i}>{j.text}</li>)}
                      </ul>
                    )}
                    <div className="flex flex-wrap gap-2">
                      {t.confidence === "medium" && (
                        <Button size="sm" onClick={() => quick(t, t.category)} disabled={busyId === t.id} aria-busy={busyId === t.id || undefined} aria-label={`Looks right: ${t.description} as ${t.category}`}><Check />Looks right</Button>
                      )}
                      {(t.suggestions.length ? t.suggestions : (["Food & Dining", "Groceries", "Transport", "Shopping"] as Category[]))
                        .filter((c) => !(t.confidence === "medium" && c === t.category))
                        .map((c) => (
                          <Button key={c} size="sm" variant="secondary" onClick={() => quick(t, c)} disabled={busyId === t.id} aria-label={`${c}: mark ${t.description}, ${inr(t.amount)} on ${t.date}`}>
                            {c}
                          </Button>
                        ))}
                      <Button size="sm" variant="ghost" onClick={() => onEdit(t)} aria-haspopup="dialog" aria-label={`Edit… ${t.description}, ${inr(t.amount)} on ${t.date}`}>Edit…</Button>
                    </div>
                  </div>
                </div>
              </Card>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
