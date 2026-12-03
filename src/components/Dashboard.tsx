"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { api } from "@/lib/client/api";
import type { Category, Enriched, QuickNote, Rule } from "@/lib/types";
import { buildJoggerIndex, monthLabel, monthOf, monthsIn } from "@/lib/engine/insights";
import { needsReview } from "@/lib/engine/enrich";
import { Alert, Button, Logo, cx } from "./ui";
import { EditTxnDialog } from "./EditTxnDialog";
import { Overview } from "./tabs/Overview";
import { Review } from "./tabs/Review";
import { Transactions } from "./tabs/Transactions";
import { Capture } from "./tabs/Capture";
import { Upload, type StatementRow } from "./tabs/Upload";
import { Settings } from "./tabs/Settings";

export interface Me {
  email: string;
  name: string | null;
  aiEnabled: boolean;
  aiAvailable: boolean;
}

export interface AppData {
  txns: Enriched[];
  budgets: Partial<Record<Category, number>>;
  rules: Rule[];
  notes: QuickNote[];
  statements: StatementRow[];
}

const TABS = ["Overview", "Review", "Transactions", "Capture", "Upload", "Settings"] as const;
type Tab = (typeof TABS)[number];

export function Dashboard({ user: initialUser }: { user: Me }) {
  const router = useRouter();
  const [user, setUser] = useState(initialUser);
  const [data, setData] = useState<AppData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>("Overview");
  const [month, setMonth] = useState<string | null>(null);
  const [editing, setEditingState] = useState<Enriched | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const mainRef = useRef<HTMLElement>(null);
  const seq = useRef(0);
  const sentToUpload = useRef(false);

  const setEditing = useCallback((t: Enriched | null) => {
    if (t) opener.current = document.activeElement as HTMLElement | null;
    setEditingState(t);
    if (!t) {
      // Return focus to whatever opened the dialog, or to the main region if that row is gone
      requestAnimationFrame(() => (opener.current?.isConnected ? opener.current : mainRef.current)?.focus());
    }
  }, []);

  const refresh = useCallback(async () => {
    const id = ++seq.current;
    try {
      const [t, b, r, n, s] = await Promise.all([
        api<{ txns: Enriched[] }>("/api/transactions"),
        api<{ budgets: AppData["budgets"] }>("/api/budgets"),
        api<{ rules: Rule[] }>("/api/rules"),
        api<{ notes: QuickNote[] }>("/api/notes"),
        api<{ statements: StatementRow[] }>("/api/statements"),
      ]);
      if (id !== seq.current) return; // a newer refresh superseded this one
      setData({ txns: t.txns, budgets: b.budgets, rules: r.rules, notes: n.notes, statements: s.statements });
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't load your data");
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const months = useMemo(() => (data ? monthsIn(data.txns) : []), [data]);
  const activeMonth = month && months.includes(month) ? month : months[0] ?? null;
  const monthTxns = useMemo(() => (data && activeMonth ? data.txns.filter((t) => monthOf(t.date) === activeMonth) : []), [data, activeMonth]);
  const reviewCount = useMemo(() => (data ? data.txns.filter(needsReview).length : 0), [data]);
  const index = useMemo(() => buildJoggerIndex(data?.txns ?? []), [data]);

  useEffect(() => {
    if (data && !data.txns.length && !sentToUpload.current) {
      sentToUpload.current = true;
      setTab("Upload");
    }
  }, [data]);

  function selectTab(t: Tab) {
    setTab(t);
    requestAnimationFrame(() => mainRef.current?.focus());
  }

  async function logout() {
    await api("/api/auth/logout", { method: "POST" }).catch(() => {});
    router.replace("/login");
    router.refresh();
  }

  return (
    <div className="min-h-screen">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-lg focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-20 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-3">
          <Logo />
          <div className="flex items-center gap-2">
            {months.length > 0 && (
              <label className="text-sm">
                <span className="sr-only">Month</span>
                <select name="month" value={activeMonth ?? ""} onChange={(e) => setMonth(e.target.value)} className="h-9 rounded-lg border border-line bg-surface px-2 text-sm">
                  {months.map((m) => (
                    <option key={m} value={m}>{monthLabel(m)}</option>
                  ))}
                </select>
              </label>
            )}
            <Button variant="ghost" size="sm" onClick={logout} title={user.email}>Sign out</Button>
          </div>
        </div>
        <nav aria-label="Sections" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 sm:px-4">
          {TABS.map((t) => (
            <button
              key={t}
              onClick={() => selectTab(t)}
              aria-current={tab === t ? "true" : undefined}
              className={cx("relative whitespace-nowrap px-3 py-2.5 text-sm", tab === t ? "font-semibold text-ink" : "text-muted hover:text-ink")}
            >
              {t}
              {t === "Review" && reviewCount > 0 && <span className="ml-1.5 rounded-full bg-warn-soft px-1.5 py-0.5 text-xs text-warn"><span className="sr-only">, </span>{reviewCount}<span className="sr-only"> to review</span></span>}
              {tab === t && <span className="absolute inset-x-2 bottom-0 h-0.5 rounded bg-brand" />}
            </button>
          ))}
        </nav>
      </header>

      <main ref={mainRef} id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-6 focus:outline-none">
        {error && <Alert kind="error">{error}</Alert>}
        {!data && !error && <p className="py-20 text-center text-muted">Loading your transactions…</p>}
        {data && (
          <>
            {tab === "Overview" && <Overview txns={monthTxns} all={data.txns} budgets={data.budgets} month={activeMonth} onGoReview={() => selectTab("Review")} onGoUpload={() => selectTab("Upload")} />}
            {tab === "Review" && <Review txns={monthTxns} all={data.txns} index={index} onEdit={setEditing} onChanged={refresh} otherMonths={reviewCount - monthTxns.filter(needsReview).length} />}
            {tab === "Transactions" && <Transactions txns={monthTxns} onEdit={setEditing} />}
            {tab === "Capture" && <Capture notes={data.notes} txns={data.txns} onChanged={refresh} />}
            {tab === "Upload" && <Upload statements={data.statements} onChanged={refresh} onDone={() => selectTab("Review")} />}
            {tab === "Settings" && <Settings user={user} setUser={setUser} data={data} onChanged={refresh} />}
          </>
        )}
      </main>

      {editing && data && <EditTxnDialog txn={editing} all={data.txns} index={index} onClose={() => setEditing(null)} onSaved={async () => { setEditing(null); await refresh(); }} />}
    </div>
  );
}
