"use client";
import { useMemo, useState } from "react";
import { CATEGORIES, type Category, type Enriched } from "@/lib/types";
import { CategoryBadge, ConfidenceLabel, Input, Select, inr } from "../ui";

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
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <h1 className="max-w-none text-2xl font-medium">Transactions</h1>
        <div className="flex w-full flex-wrap gap-2 sm:w-auto">
          <label className="min-w-0 basis-full sm:basis-auto">
            <span className="sr-only">Search</span>
            <Input name="q" type="search" placeholder="Search description or narration" value={q} onChange={(e) => setQ(e.target.value)} className="sm:w-64" />
          </label>
          <label>
            <span className="sr-only">Category</span>
            <Select name="category" value={cat} onChange={(e) => setCat(e.target.value as Category | "All")}>
              <option>All</option>
              {CATEGORIES.map((c) => <option key={c}>{c}</option>)}
            </Select>
          </label>
        </div>
      </div>
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm text-muted">
        <span className="tabular">{rows.length} shown</span>
        <span>Net <span className="font-medium text-ink tabular">{inr(total, { sign: true })}</span></span>
        <span>Click any row to relabel it.</span>
      </div>
      <ul className="divide-y divide-line border-y border-line">
        {rows.map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => onEdit(t)} aria-haspopup="dialog" aria-label={`${t.date}: ${t.description}, ${t.category}, ${inr(t.amount, { sign: true })}. Edit`} className="flex w-full items-start gap-3 px-2 py-3 text-left transition-colors duration-200 hover:bg-surface sm:gap-4 sm:px-3">
              <div className="w-12 shrink-0 pt-px text-sm text-muted tabular sm:w-16">{t.date.slice(5).split("-").reverse().join("/")}</div>
              <div className="min-w-0 flex-1">
                <div className="truncate font-medium">{t.description}</div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
                  <CategoryBadge category={t.category} />
                  <ConfidenceLabel confidence={t.confidence} />
                  {t.userNote && <span className="text-sm text-muted">note</span>}
                </div>
                <div className="mt-1 truncate font-mono text-xs text-muted">{t.narration}</div>
              </div>
              <div className="shrink-0 font-medium text-ink tabular">{inr(t.amount, { sign: true })}</div>
            </button>
          </li>
        ))}
        {!rows.length && <li className="px-4 py-10 text-center text-sm text-muted">No transactions match.</li>}
      </ul>
    </div>
  );
}
