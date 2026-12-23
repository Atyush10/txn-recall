/** Summary of user-testing measurements (scripts/metrics.ts). Pure, so it can be tested without a database. */
export interface MetricRow {
  isDemo: boolean;
  totalLines: number;
  autoDone: number;
  taggedByUser: number;
  stillInReview: number;
  inboxOpenedAt: Date | null;
  inboxClearedAt: Date | null;
}

export interface MetricSummary {
  uploads: number;
  lines: number;
  /** Shares of all lines across these uploads, in whole percent */
  autoPct: number;
  taggedPct: number;
  reviewPct: number;
  inboxOpened: number;
  inboxCleared: number;
  /** Minutes from first opening the inbox to clearing it, over the uploads that cleared it */
  clearMinutes: { median: number; min: number; max: number } | null;
}

const pct = (n: number, d: number) => (d ? Math.round((n / d) * 100) : 0);

export function median(xs: number[]): number {
  const s = [...xs].sort((a, b) => a - b);
  const m = s.length >> 1;
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

export function summarizeMetrics(rows: MetricRow[]): MetricSummary {
  const lines = rows.reduce((a, r) => a + r.totalLines, 0);
  const sum = (k: "autoDone" | "taggedByUser" | "stillInReview") => rows.reduce((a, r) => a + r[k], 0);
  const mins = rows
    .filter((r) => r.inboxOpenedAt && r.inboxClearedAt)
    .map((r) => Math.round(((r.inboxClearedAt!.getTime() - r.inboxOpenedAt!.getTime()) / 60000) * 10) / 10);
  return {
    uploads: rows.length,
    lines,
    autoPct: pct(sum("autoDone"), lines),
    taggedPct: pct(sum("taggedByUser"), lines),
    reviewPct: pct(sum("stillInReview"), lines),
    inboxOpened: rows.filter((r) => r.inboxOpenedAt).length,
    inboxCleared: mins.length,
    clearMinutes: mins.length ? { median: median(mins), min: Math.min(...mins), max: Math.max(...mins) } : null,
  };
}
