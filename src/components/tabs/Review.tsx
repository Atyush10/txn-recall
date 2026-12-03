"use client";
import { useMemo, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { CATEGORIES, type Category, type Enriched } from "@/lib/types";
import { memoryJoggers, type JoggerIndex } from "@/lib/engine/insights";
import { needsReview } from "@/lib/engine/enrich";
import { Alert, Button, Card, CategoryBadge, ConfidenceDot, Input, catEmoji, cx, inr } from "../ui";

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
      <Card className="py-14 text-center">
        <div className="text-4xl" aria-hidden>🎉</div>
        <h1 className="mt-3 text-xl font-semibold">All caught up</h1>
        <p className="mt-1 text-sm text-muted">Every transaction this month is identified.{otherMonths > 0 && ` ${otherMonths} still need a look in other months — switch month at the top.`}</p>
      </Card>
    );
  }

  const smallUnknown = queue.filter((t) => t.confidence === "low" && t.amount < 0 && -t.amount <= 200);

  return (
    <div className="space-y-4">
      <div>
        <h1 ref={headingRef} tabIndex={-1} className="text-2xl font-semibold focus:outline-none">Review</h1>
        <p className="text-sm text-muted">{queue.length} transactions need a quick look. Tap a category to confirm — payees you pay often are remembered.</p>
      </div>
      <div aria-live="polite" role="status">{msg?.kind === "success" && <Alert kind="success">{msg.text}</Alert>}</div>
      {msg?.kind === "error" && <Alert kind="error">{msg.text}</Alert>}

      <Card className="space-y-3 p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
          <span><b>{selected.size}</b> selected</span>
          <div className="flex gap-2">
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
              <select name="bulkCategory" value={bulkCat} onChange={(e) => setBulkCat(e.target.value as Category)} className="h-10 rounded-lg border border-line bg-surface px-2 text-sm">
                {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
              </select>
            </label>
            <Button onClick={bulk} disabled={!bulkDesc.trim()}>Label {selected.size}</Button>
          </div>
        )}
      </Card>

      <ul className="space-y-3">
        {queue.map((t) => {
          const joggers = memoryJoggers(t, index);
          const n = repeats.get(t.payeeKey) ?? 1;
          return (
            <li key={t.id}>
              <Card className={cx("p-4", selected.has(t.id) && "ring-2 ring-brand")}>
                <div className="flex gap-3">
                  <label className="-m-2 grid h-10 w-10 shrink-0 cursor-pointer place-items-center"><input type="checkbox" name="select" value={t.id} aria-label={`Select ${t.description} on ${t.date}`} checked={selected.has(t.id)} onChange={() => toggle(t.id)} className="h-5 w-5" /></label>
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="font-medium">{t.description}{n > 1 && <span className="ml-2 rounded-full bg-brand-soft px-2 py-0.5 text-xs text-brand">{n}× this month</span>}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                          <span>{t.date}</span>
                          <ConfidenceDot confidence={t.confidence} />
                          <CategoryBadge category={t.category} />
                        </div>
                      </div>
                      <div className={cx("text-lg font-semibold tabular", t.amount > 0 && "text-good")}>{inr(t.amount, { sign: true })}</div>
                    </div>
                    <p className="text-sm text-muted">{t.reason}</p>
                    <ul className="space-y-0.5 text-sm text-muted">
                      {joggers.filter((j) => j.kind !== "weekday").map((j, i) => <li key={i}>💭 {j.text}</li>)}
                      <li className="text-xs">{joggers.find((j) => j.kind === "weekday")?.text}</li>
                    </ul>
                    <div className="flex flex-wrap gap-2 pt-1">
                      {t.confidence === "medium" && (
                        <Button size="sm" onClick={() => quick(t, t.category)} disabled={busyId === t.id} aria-label={`Looks right: ${t.description} as ${t.category}`}>✓ Looks right</Button>
                      )}
                      {(t.suggestions.length ? t.suggestions : (["Food & Dining", "Groceries", "Transport", "Shopping"] as Category[]))
                        .filter((c) => !(t.confidence === "medium" && c === t.category))
                        .map((c) => (
                          <Button key={c} size="sm" variant="secondary" onClick={() => quick(t, c)} disabled={busyId === t.id} aria-label={`${c}: mark ${t.description}, ${inr(t.amount)} on ${t.date}`}>
                            <span aria-hidden>{catEmoji(c)}</span> {c}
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
