"use client";
import { useMemo } from "react";
import type { Category, Enriched } from "@/lib/types";
import { byCategory, monthLabel, recurring, smallLeakage, summarize, topPayees } from "@/lib/engine/insights";
import { Button, Card, catEmoji, cx, inr } from "../ui";

export function Overview({ txns, all, budgets, month, onGoReview, onGoUpload }: {
  txns: Enriched[];
  all: Enriched[];
  budgets: Partial<Record<Category, number>>;
  month: string | null;
  onGoReview: () => void;
  onGoUpload: () => void;
}) {
  const s = useMemo(() => summarize(txns), [txns]);
  const cats = useMemo(() => byCategory(txns), [txns]);
  const rec = useMemo(() => recurring(all), [all]);
  const leak = useMemo(() => smallLeakage(txns), [txns]);
  const top = useMemo(() => topPayees(txns, 6), [txns]);

  if (!month) {
    return (
      <Card className="py-14 text-center">
        <h1 className="text-xl font-semibold">Upload your first statement</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Export your bank statement as CSV and drop it in. We'll decode and categorise every transaction.</p>
        <Button className="mt-5" onClick={onGoUpload}>Upload statement</Button>
      </Card>
    );
  }

  const maxCat = Math.max(1, ...cats.map((c) => Math.max(c.amount, budgets[c.category] ?? 0)));
  const budgetCats = (Object.keys(budgets) as Category[]).filter((c) => !cats.some((x) => x.category === c));

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{monthLabel(month)}</h1>
          <p className="text-sm text-muted">{s.count} transactions · {s.identifiedPct}% identified automatically ({s.identifiedValuePct}% of money)</p>
        </div>
        {s.toReview > 0 && <Button onClick={onGoReview}>Review {s.toReview} transaction{s.toReview === 1 ? "" : "s"}</Button>}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Money in", inr(s.moneyIn), "text-good"],
          ["Money out", inr(s.moneyOut), ""],
          ["Spent", inr(s.spend), ""],
          ["Net", inr(s.net, { sign: true }), s.net >= 0 ? "text-good" : "text-bad"],
        ].map(([l, v, c]) => (
          <Card key={l} className="p-4">
            <div className="text-xs uppercase tracking-wide text-muted">{l}</div>
            <div className={cx("mt-1 text-2xl font-semibold tabular", c)}>{v}</div>
          </Card>
        ))}
      </div>

      <div className="grid gap-5 lg:grid-cols-5">
        <Card className="lg:col-span-3">
          <h2 className="font-semibold">Where the money went</h2>
          <p className="text-xs text-muted">Excludes transfers, investments and income. Grey line = budget.</p>
          <ul className="mt-4 space-y-3">
            {cats.map((c) => {
              const budget = budgets[c.category];
              const over = budget != null && c.amount > budget;
              return (
                <li key={c.category}>
                  <div className="flex justify-between gap-2 text-sm">
                    <span><span aria-hidden>{catEmoji(c.category)}</span> {c.category} <span className="text-muted">· {c.count}</span></span>
                    <span className={cx("tabular", over && "font-semibold text-bad")}>
                      {inr(c.amount)}{budget != null && <span className="text-muted"> / {inr(budget)}</span>}{over && <span className="sr-only"> (over budget)</span>}
                    </span>
                  </div>
                  <div className="relative mt-1 h-2 rounded-full bg-surface-2">
                    <div className={cx("h-2 rounded-full", over ? "bg-bad" : c.category === "Uncategorised" ? "bg-warn" : "bg-brand")} style={{ width: `${(c.amount / maxCat) * 100}%` }} />
                    {budget != null && <div aria-hidden className="absolute top-[-3px] h-[14px] w-0.5 bg-muted" style={{ left: `${Math.min(100, (budget / maxCat) * 100)}%` }} />}
                  </div>
                </li>
              );
            })}
            {budgetCats.map((c) => (
              <li key={c} className="flex justify-between text-sm text-muted">
                <span>{catEmoji(c)} {c}</span>
                <span className="tabular">₹0 / {inr(budgets[c]!)}</span>
              </li>
            ))}
            {!cats.length && <li className="text-sm text-muted">No spending this month.</li>}
          </ul>
        </Card>

        <div className="space-y-5 lg:col-span-2">
          <Card>
            <h2 className="font-semibold">Small-payment leakage</h2>
            <p className="mt-1 text-sm text-muted">Payments of ₹200 or less</p>
            <div className="mt-3 text-2xl font-semibold tabular">{inr(leak.amount)}</div>
            <p className="text-sm text-muted">{leak.count} payments{leak.unidentified ? ` · ${leak.unidentified} still unidentified` : ""}</p>
          </Card>
          <Card>
            <h2 className="font-semibold">Recurring payments</h2>
            <p className="text-xs text-muted">Same payee, similar amount, 2+ months</p>
            <ul className="mt-3 space-y-2 text-sm">
              {rec.slice(0, 8).map((r) => (
                <li key={r.payeeKey} className="flex justify-between gap-2">
                  <span className="truncate">{catEmoji(r.category)} {r.label}</span>
                  <span className="whitespace-nowrap tabular text-muted">~{inr(r.typical)} · {r.months} mo</span>
                </li>
              ))}
              {!rec.length && <li className="text-muted">Upload two or more months to spot subscriptions and EMIs.</li>}
            </ul>
          </Card>
          <Card>
            <h2 className="font-semibold">Top payees</h2>
            <ul className="mt-3 space-y-2 text-sm">
              {top.map((p) => (
                <li key={p.label} className="flex justify-between gap-2">
                  <span className="truncate">{catEmoji(p.category)} {p.label}</span>
                  <span className="whitespace-nowrap tabular text-muted">{inr(p.amount)} · {p.count}×</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
