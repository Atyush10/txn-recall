"use client";
import { useMemo, useState } from "react";
import { CATEGORIES, type Category, type Enriched } from "@/lib/types";
import { Card, CategoryBadge, ConfidenceDot, Input, cx, inr } from "../ui";

export function Transactions({ txns, onEdit }: { txns: Enriched[]; onEdit: (t: Enriched) => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState<Category | "All">("All");
  const rows = useMemo(() => {
    const s = q.trim().toLowerCase();
    return [...txns]
      .filter((t) => (cat === "All" || t.category === cat) && (!s || `${t.description} ${t.narration} ${t.userNote ?? ""}`.toLowerCase().includes(s)))
      .sort((a, b) => b.date.localeCompare(a.date));
  }, [txns, q, cat]);
  const total = rows.reduce((s, t) => s + t.amount, 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        <div className="flex flex-wrap gap-2">
          <label>
            <span className="sr-only">Search</span>
            <Input name="q" type="search" placeholder="Search description or narration" value={q} onChange={(e) => setQ(e.target.value)} className="w-64" />
          </label>
          <label>
            <span className="sr-only">Category</span>
            <select name="category" value={cat} onChange={(e) => setCat(e.target.value as Category | "All")} className="h-10 rounded-lg border border-line bg-surface px-2 text-sm">
              <option>All</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </select>
          </label>
        </div>
      </div>
      <p className="text-sm text-muted">{rows.length} shown · net {inr(total, { sign: true })}. Click any row to relabel it.</p>
      <Card className="overflow-hidden p-0">
        <ul className="divide-y divide-line">
          {rows.map((t) => (
            <li key={t.id}>
              <button onClick={() => onEdit(t)} aria-haspopup="dialog" aria-label={`${t.date}: ${t.description}, ${t.category}, ${inr(t.amount, { sign: true })}. Edit`} className="flex w-full items-center gap-3 px-4 py-3 text-left hover:bg-surface-2">
                <div className="w-20 shrink-0 text-xs text-muted tabular">{t.date.slice(5).split("-").reverse().join("/")}</div>
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{t.description}</div>
                  <div className="mt-0.5 flex flex-wrap items-center gap-2">
                    <CategoryBadge category={t.category} />
                    <ConfidenceDot confidence={t.confidence} />
                    {t.userNote && <span className="text-xs text-muted">📝 note</span>}
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-muted">{t.narration}</div>
                </div>
                <div className={cx("shrink-0 font-semibold tabular", t.amount > 0 && "text-good")}>{inr(t.amount, { sign: true })}</div>
              </button>
            </li>
          ))}
          {!rows.length && <li className="px-4 py-10 text-center text-sm text-muted">No transactions match.</li>}
        </ul>
      </Card>
    </div>
  );
}
