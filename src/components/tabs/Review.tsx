"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { api } from "@/lib/client/api";
import { CATEGORIES, type Category, type Enriched } from "@/lib/types";
import { memoryJoggers, reviewGroups, type JoggerIndex, type ReviewGroup } from "@/lib/engine/insights";
import { needsReview, ruleableKey } from "@/lib/engine/enrich";
import { Alert, Button, Card, CategoryBadge, StatusLabel, Input, Select, cx, inr } from "../ui";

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

const DEFAULT_CHOICES: Category[] = ["Food & Dining", "Groceries", "Transport", "Shopping"];
const label = (t: Enriched, category: Category, description = t.description) => (/^Local shop \(.*\)$/.test(description) && QUICK_LABEL[category] ? QUICK_LABEL[category]! : description);

export function Review({ txns, index, onEdit, onChanged, otherMonths }: { txns: Enriched[]; all: Enriched[]; index: JoggerIndex; onEdit: (t: Enriched) => void; onChanged: () => Promise<void>; otherMonths: number }) {
  const headingRef = useRef<HTMLHeadingElement>(null);
  const queue = useMemo(() => txns.filter(needsReview), [txns]);
  const groups = useMemo(() => reviewGroups(queue), [queue]);
  // User-testing measurement (counts only): first open, then every change to what's left
  const firstReport = useRef(true);
  useEffect(() => {
    const event = firstReport.current ? "open" : "change";
    firstReport.current = false;
    void api("/api/metrics/inbox", { method: "POST", json: { event } }).catch(() => {});
  }, [queue.length]);
  const [open, setOpen] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [busy, setBusy] = useState<string | null>(null);
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const [bulkDesc, setBulkDesc] = useState("");
  const [bulkCat, setBulkCat] = useState<Category>("Food & Dining");

  async function run(busyKey: string, work: () => Promise<string>) {
    setBusy(busyKey);
    setMsg(null);
    try {
      const text = await work();
      await onChanged();
      headingRef.current?.focus();
      setMsg({ kind: "success", text });
    } catch (e) {
      setMsg({ kind: "error", text: e instanceof Error ? e.message : "Couldn't save" });
    } finally {
      setBusy(null);
    }
  }

  /** One line. In a group it's just that line; a lone person payment still becomes a rule, as before. */
  const tagLine = (t: Enriched, category: Category, applyToPayee: boolean) =>
    run(t.id, async () => {
      await api(`/api/transactions/${encodeURIComponent(t.id)}`, { method: "PATCH", json: { description: label(t, category), category, applyToPayee } });
      return applyToPayee ? "Saved. Future payments to this payee will be labelled the same way." : "Saved.";
    });

  /** Whole group: a rule when the payee is specific (covers past and future lines), else a one-off label on each line. */
  const tagGroup = (g: ReviewGroup, category: Category) =>
    run(g.key, async () => {
      const t = g.txns[0];
      if (ruleableKey(g.key)) {
        await api(`/api/transactions/${encodeURIComponent(t.id)}`, { method: "PATCH", json: { description: label(t, category), category, applyToPayee: true } });
        return `Saved. ${g.txns.length} payments to ${g.label} updated, and future ones will be too.`;
      }
      const r = await api<{ updated: number }>("/api/transactions/bulk", { method: "POST", json: { ids: g.txns.map((x) => x.id), description: label(t, category), category } });
      return `Labelled ${r.updated} transactions.`;
    });

  async function bulk() {
    if (!selected.size || !bulkDesc.trim()) return;
    await run("bulk", async () => {
      const r = await api<{ updated: number }>("/api/transactions/bulk", { method: "POST", json: { ids: [...selected], description: bulkDesc.trim(), category: bulkCat } });
      setSelected(new Set());
      setBulkDesc("");
      return `Labelled ${r.updated} transactions.`;
    });
  }

  const flip = (set: (f: (s: Set<string>) => Set<string>) => void, id: string) =>
    set((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });

  if (!queue.length) {
    return (
      <Card className="px-6 py-16 text-center">
        <h1 className="mx-auto text-xl font-medium">All caught up</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Nothing left to review this month.{otherMonths > 0 && ` ${otherMonths} still need a look in other months. Switch month at the top.`}</p>
      </Card>
    );
  }

  const smallUnknown = queue.filter((t) => t.confidence === "low" && t.amount < 0 && -t.amount <= 200);

  function choices(t: Enriched, busyKey: string, onPick: (c: Category) => void, what: string) {
    return (
      <div className="flex flex-wrap gap-2">
        {t.confidence === "medium" && (
          <Button size="sm" onClick={() => onPick(t.category)} disabled={busy === busyKey} aria-busy={busy === busyKey || undefined} aria-label={`Looks right: ${what} as ${t.category}`}><Check />Looks right</Button>
        )}
        {(t.suggestions.length ? t.suggestions : DEFAULT_CHOICES)
          .filter((c) => !(t.confidence === "medium" && c === t.category))
          .map((c) => (
            <Button key={c} size="sm" variant="secondary" onClick={() => onPick(c)} disabled={busy === busyKey} aria-label={`${c}: mark ${what}`}>
              {c}
            </Button>
          ))}
        <Button size="sm" variant="ghost" onClick={() => onEdit(t)} aria-haspopup="dialog" aria-label={`Edit… ${what}`}>Edit…</Button>
      </div>
    );
  }

  function line(t: Enriched, inGroup: boolean) {
    const joggers = memoryJoggers(t, index);
    const weekday = joggers.find((j) => j.kind === "weekday")?.text;
    return (
      <Card className={cx("p-4 sm:p-6", selected.has(t.id) && "outline-2 -outline-offset-1 outline-brand")}>
        <div className="flex gap-3">
          <label className="-m-3 grid h-11 w-11 shrink-0 cursor-pointer place-items-center"><input type="checkbox" name="select" value={t.id} aria-label={`Select ${t.description} on ${t.date}`} checked={selected.has(t.id)} onChange={() => flip(setSelected, t.id)} className="h-5 w-5 accent-[var(--color-accent)]" /></label>
          <div className="min-w-0 flex-1 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0">
                <div className="text-base font-medium break-words">{t.description}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
                  <span className="tabular">{weekday ?? t.date}</span>
                  <CategoryBadge category={t.category} />
                </div>
              </div>
              <div className="shrink-0 text-lg font-medium text-ink tabular">{inr(t.amount, { sign: true })}</div>
            </div>
            <p className="text-sm text-ink-2">
              <StatusLabel txn={t} />
              <span className="mx-2 inline-block h-3 w-px translate-y-px bg-line align-baseline" aria-hidden />
              {t.reason}
            </p>
            {joggers.some((j) => j.kind !== "weekday") && (
              <ul className="space-y-1 border-l border-line pl-3 text-sm text-muted">
                {joggers.filter((j) => j.kind !== "weekday").map((j, i) => <li key={i}>{j.text}</li>)}
              </ul>
            )}
            {choices(t, t.id, (c) => tagLine(t, c, !inGroup && t.source === "p2p"), `${t.description}, ${inr(t.amount)} on ${t.date}`)}
          </div>
        </div>
      </Card>
    );
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6">
      <div>
        <h1 ref={headingRef} tabIndex={-1} className="max-w-none text-2xl font-medium focus:outline-none">Review</h1>
        <p className="mt-2 text-sm text-muted">
          {queue.length} {queue.length === 1 ? "transaction needs" : "transactions need"} a quick look this month, grouped into {groups.length} {groups.length === 1 ? "payee" : "payees"}, biggest first{otherMonths > 0 && `, and ${otherMonths} in other months (switch month at the top)`}. Tag a payee once and all its lines follow.
        </p>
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
        {groups.map((g) => {
          if (g.txns.length === 1) return <li key={g.key}>{line(g.txns[0], false)}</li>;
          const t = g.txns[0];
          const isOpen = open.has(g.key);
          const listId = `group-${g.key.replace(/[^\w-]/g, "_")}`;
          return (
            <li key={g.key}>
              <Card className="p-4 sm:p-6">
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <h2 className="max-w-none text-base font-medium break-words [font-family:var(--font-body)] tracking-normal">{t.description}</h2>
                      <p className="mt-1 text-sm text-muted break-all">{g.label}</p>
                      <p className="text-sm text-muted tabular">
                        {g.txns.length} payments, average {inr(g.average)}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <div className="text-lg font-medium text-ink tabular">{inr(g.total, { sign: true })}</div>
                      <div className="text-sm text-muted">total</div>
                    </div>
                  </div>
                  <p className="text-sm text-ink-2">
                    <StatusLabel txn={t} />
                    <span className="mx-2 inline-block h-3 w-px translate-y-px bg-line align-baseline" aria-hidden />
                    {t.reason}
                  </p>
                  {choices(t, g.key, (c) => tagGroup(g, c), `all ${g.txns.length} payments to ${g.label}`)}
                  <Button size="sm" variant="ghost" aria-expanded={isOpen} aria-controls={listId} onClick={() => flip(setOpen, g.key)}>
                    {isOpen ? "Hide the lines" : `Show the ${g.txns.length} lines`}
                  </Button>
                </div>
              </Card>
              {isOpen && (
                <ul id={listId} className="mt-2 space-y-2 border-l border-line pl-4" aria-label={`Payments to ${g.label}`}>
                  {g.txns.map((x) => <li key={x.id}>{line(x, true)}</li>)}
                </ul>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
