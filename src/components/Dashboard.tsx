"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { FEATURE_BUDGETS } from "@/lib/features";
import { api } from "@/lib/client/api";
import type { Category, Enriched, QuickNote, Rule } from "@/lib/types";
import { buildJoggerIndex, monthLabel, monthOf, monthsIn } from "@/lib/engine/insights";
import { needsReview } from "@/lib/engine/enrich";
import { Alert, Button, Logo, Select, cx } from "./ui";
import { EditTxnDialog } from "./EditTxnDialog";
import { Overview } from "./tabs/Overview";
import { Review } from "./tabs/Review";
import { Transactions } from "./tabs/Transactions";
import { Capture } from "./tabs/Capture";
import { Upload, type StatementRow } from "./tabs/Upload";
import { Settings } from "./tabs/Settings";
import { ThemeToggle } from "./ThemeToggle";

export interface Me {
  email: string;
  name: string | null;
  aiEnabled: boolean;
  isDemo: boolean;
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
        FEATURE_BUDGETS ? api<{ budgets: AppData["budgets"] }>("/api/budgets") : Promise.resolve({ budgets: {} }),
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
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:left-2 focus:top-2 focus:z-50 focus:rounded-[var(--radius-inner)] focus:bg-surface focus:px-3 focus:py-2">Skip to content</a>
      <header className="sticky top-0 z-20 border-b border-line bg-bg/90 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 pt-3 sm:px-6">
          <Logo />
          <div className="flex min-w-0 items-center gap-1 sm:gap-2">
            {months.length > 0 && (
              <label className="shrink-0 text-sm">
                <span className="sr-only">Month</span>
                <Select
                  name="month"
                  shape="pill"
                  value={activeMonth ?? ""}
                  onChange={(e) => setMonth(e.target.value)}
                  className="min-h-9"
                >
                  {months.map((m) => (
                    <option key={m} value={m}>{monthLabel(m)}</option>
                  ))}
                </Select>
              </label>
            )}
            <ThemeToggle />
            <Button variant="ghost" size="sm" onClick={logout} title={user.email} className="max-sm:px-3">Sign out</Button>
          </div>
        </div>
        <nav aria-label="Sections" className="mx-auto flex max-w-6xl gap-1 overflow-x-auto px-2 sm:px-4">
          {TABS.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => selectTab(t)}
              aria-current={tab === t ? "true" : undefined}
              className={cx(
                "relative inline-flex min-h-11 items-center gap-2 whitespace-nowrap px-3 text-sm transition-colors duration-200",
                tab === t ? "font-medium text-ink" : "text-muted hover:text-ink",
              )}
            >
              {t}
              {t === "Review" && reviewCount > 0 && <span className="rounded-[var(--radius-pill)] bg-warn-soft px-2 text-xs leading-5 text-warn tabular"><span className="sr-only">, </span>{reviewCount}<span className="sr-only"> to review</span></span>}
              {tab === t && <span aria-hidden className="absolute inset-x-3 bottom-0 h-0.5 rounded-[var(--radius-pill)] bg-brand" />}
            </button>
          ))}
        </nav>
      </header>

      <main ref={mainRef} id="main" tabIndex={-1} className="mx-auto max-w-6xl scroll-mt-24 px-4 py-6 focus:outline-none sm:px-6 sm:py-10">
        {user.isDemo && (
          <div className="mb-6"><Alert kind="info"><b className="font-medium">Sample data.</b> A made-up month so you can try Recall without signing up; it is deleted within 24 hours. <a href="/signup" className="underline underline-offset-2">Use my own statement</a></Alert></div>
        )}
        {error && <Alert kind="error">{error}</Alert>}
        {!data && !error && (
          <div aria-busy="true" className="space-y-6">
            <p className="text-sm text-muted">Loading your transactions…</p>
            <div aria-hidden className="space-y-3 motion-safe:animate-pulse">
              <div className="h-10 w-48 rounded-[var(--radius-inner)] bg-surface" />
              <div className="h-24 rounded-[var(--radius-card)] bg-surface" />
              <div className="h-64 rounded-[var(--radius-card)] bg-surface" />
            </div>
          </div>
        )}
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
