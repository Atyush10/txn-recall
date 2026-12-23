import { describe, expect, it } from "vitest";
import { median, summarizeMetrics, type MetricRow } from "../metrics";

const t = (min: number) => new Date(Date.UTC(2026, 11, 1, 10, min));
const row = (o: Partial<MetricRow>): MetricRow => ({ isDemo: false, totalLines: 10, autoDone: 6, taggedByUser: 2, stillInReview: 2, inboxOpenedAt: null, inboxClearedAt: null, ...o });

describe("summarizeMetrics", () => {
  it("pools line shares across uploads and times only uploads whose inbox was cleared", () => {
    const s = summarizeMetrics([
      row({ inboxOpenedAt: t(0), inboxClearedAt: t(4), stillInReview: 0, taggedByUser: 4 }),
      row({ totalLines: 30, autoDone: 20, taggedByUser: 0, stillInReview: 10, inboxOpenedAt: t(0) }),
      row({ inboxOpenedAt: t(0), inboxClearedAt: t(10), stillInReview: 0, taggedByUser: 4 }),
    ]);
    expect(s).toMatchObject({ uploads: 3, lines: 50, autoPct: 64, taggedPct: 16, reviewPct: 20, inboxOpened: 3, inboxCleared: 2 });
    expect(s.clearMinutes).toEqual({ median: 7, min: 4, max: 10 });
  });
  it("empty", () => {
    expect(summarizeMetrics([])).toMatchObject({ uploads: 0, lines: 0, autoPct: 0, inboxCleared: 0, clearMinutes: null });
  });
  it("median of odd and even lists", () => {
    expect(median([3, 1, 2])).toBe(2);
    expect(median([4, 1, 3, 2])).toBe(2.5);
  });
});
