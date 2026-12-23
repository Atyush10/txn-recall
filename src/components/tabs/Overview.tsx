"use client";
import { useMemo } from "react";
import type { Category, Enriched } from "@/lib/types";
import { byCategory, monthLabel, recurring, smallLeakage, summarize, topPayees } from "@/lib/engine/insights";
import { Button, Card, cx, inr } from "../ui";
import type { Bucket } from "@/lib/engine/enrich";

const PROGRESS: readonly [Bucket, string][] = [["auto", "Auto-done"], ["tagged", "Tagged by you"], ["review", "Needs review"]];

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
      <Card className="px-6 py-16 text-center">
        <h1 className="mx-auto text-xl font-medium">Upload your first statement</h1>
        <p className="mx-auto mt-2 max-w-md text-sm text-muted">Export your bank statement as CSV and drop it in. We’ll decode and categorise every transaction.</p>
        <Button className="mt-6" onClick={onGoUpload}>Upload statement</Button>
      </Card>
    );
  }

  const maxCat = Math.max(1, ...cats.map((c) => Math.max(c.amount, budgets[c.category] ?? 0)));
  const budgetCats = (Object.keys(budgets) as Category[]).filter((c) => !cats.some((x) => x.category === c));
  const tally: [string, string][] = [
    ["Money in", inr(s.moneyIn)],
    ["Money out", inr(s.moneyOut)],
    ["Spent", inr(s.spend)],
    ["Net", inr(s.net, { sign: true })],
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <h1 className="max-w-none text-2xl font-medium">{monthLabel(month)}</h1>
          <p className="mt-2 text-sm text-muted tabular">{s.count} transactions</p>
          <dl className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-sm">
            {PROGRESS.map(([key, label]) => (
              <div key={key}>
                <dt className="text-muted">{label}</dt>
                <dd className={cx("tabular", key === "review" && s.progress.review.count > 0 ? "text-warn" : "text-ink")}>
                  {s.progress[key].count} <span className="text-muted">({s.progress[key].valuePct}% of money)</span>
                </dd>
              </div>
            ))}
          </dl>
        </div>
        {s.progress.review.count > 0 && <Button onClick={onGoReview}>Review {s.progress.review.count} transaction{s.progress.review.count === 1 ? "" : "s"}</Button>}
      </div>

      <Card className="p-0">
        <dl className="grid grid-cols-2 sm:grid-cols-4">
          {tally.map(([l, v], i) => (
            <div
              key={l}
              className={cx(
                "flex min-w-0 flex-col-reverse gap-1 border-line px-4 py-4 sm:px-6",
                i % 2 === 1 && "border-l",
                i > 0 && "sm:border-l",
                i >= 2 && "border-t sm:border-t-0",
              )}
            >
              <dt className="text-sm text-muted">{l}</dt>
              <dd className="m-0 truncate text-xl font-medium text-ink tabular sm:text-2xl">{v}</dd>
            </div>
          ))}
        </dl>
      </Card>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-3 lg:self-start">
          <h2 className="max-w-none text-lg font-medium">Where the money went</h2>
          <p className="mt-1 text-sm text-muted">Excludes transfers, investments and income.{Object.keys(budgets).length > 0 && " Grey line = budget."}</p>
          <ul className="mt-6 space-y-4">
            {cats.map((c) => {
              const budget = budgets[c.category];
              const over = budget != null && c.amount > budget;
              return (
                <li key={c.category}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="min-w-0 truncate">
                      {c.category}
                      <span className="ml-2 text-muted tabular">{c.count}<span className="sr-only"> transactions</span></span>
                    </span>
                    <span className={cx("shrink-0 tabular", over && "font-semibold text-warn")}>
                      {inr(c.amount)}{budget != null && <span className="font-normal text-muted"> / {inr(budget)}</span>}{over && <span className="sr-only"> (over budget)</span>}
                    </span>
                  </div>
                  <div className="relative mt-2 h-2 rounded-[var(--radius-pill)] bg-surface-2">
                    <div className={cx("h-2 rounded-[var(--radius-pill)]", over || c.category === "Uncategorised" ? "bg-warn" : "bg-ink-2/70")} style={{ width: `${(c.amount / maxCat) * 100}%` }} />
                    {budget != null && <div aria-hidden className="absolute -top-1 h-4 w-0.5 rounded-[var(--radius-pill)] bg-muted" style={{ left: `${Math.min(100, (budget / maxCat) * 100)}%` }} />}
                  </div>
                </li>
              );
            })}
            {budgetCats.map((c) => (
              <li key={c} className="flex justify-between gap-3 text-sm text-muted">
                <span className="min-w-0 truncate">{c}</span>
                <span className="shrink-0 tabular">₹0 / {inr(budgets[c]!)}</span>
              </li>
            ))}
            {!cats.length && <li className="text-sm text-muted">No spending this month.</li>}
          </ul>
        </Card>

        <div className="space-y-6 lg:col-span-2">
          <Card>
            <h2 className="max-w-none text-lg font-medium">Small-payment leakage</h2>
            <p className="mt-1 text-sm text-muted">Payments of ₹200 or less</p>
            <div className="mt-4 text-2xl font-medium tabular">{inr(leak.amount)}</div>
            <p className="mt-1 text-sm text-muted tabular">{leak.count} payments</p>
            {leak.toReview > 0 && <p className="text-sm text-warn tabular">{leak.toReview} still need review</p>}
          </Card>
          <Card>
            <h2 className="max-w-none text-lg font-medium">Recurring payments</h2>
            <p className="mt-1 text-sm text-muted">Same payee, similar amount, 2+ months</p>
            <ul className="mt-4 divide-y divide-line text-sm">
              {rec.slice(0, 8).map((r) => (
                <li key={r.payeeKey} className="grid grid-cols-[minmax(0,1fr)_auto_3.5rem] items-baseline gap-3 py-2">
                  <span className="truncate">{r.label}</span>
                  <span className="text-right tabular">~{inr(r.typical)}</span>
                  <span className="text-right text-muted tabular">{r.months} mo</span>
                </li>
              ))}
              {!rec.length && <li className="py-2 text-muted">Upload two or more months to spot subscriptions and EMIs.</li>}
            </ul>
          </Card>
          <Card>
            <h2 className="max-w-none text-lg font-medium">Top payees</h2>
            <ul className="mt-4 divide-y divide-line text-sm">
              {top.map((p) => (
                <li key={p.label} className="grid grid-cols-[minmax(0,1fr)_auto_2.5rem] items-baseline gap-3 py-2">
                  <span className="truncate">{p.label}</span>
                  <span className="text-right tabular">{inr(p.amount)}</span>
                  <span className="text-right text-muted tabular">{p.count}×</span>
                </li>
              ))}
            </ul>
          </Card>
        </div>
      </div>
    </div>
  );
}
