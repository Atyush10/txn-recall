/** Prints the user-testing summary: demo sessions and real uploads kept apart. Counts only; no personal data. */
import { PrismaClient } from "@prisma/client";
import { summarizeMetrics, type MetricSummary } from "../src/lib/metrics";

function print(label: string, s: MetricSummary) {
  console.log(`\n${label}: ${s.uploads} uploads, ${s.lines} lines`);
  if (!s.uploads) return;
  console.log(`  Auto-done ${s.autoPct}%, Tagged by you ${s.taggedPct}%, Still in review ${s.reviewPct}% (of lines, now)`);
  console.log(`  Inbox opened on ${s.inboxOpened}, cleared on ${s.inboxCleared}`);
  if (s.clearMinutes) console.log(`  Time to clear the inbox: median ${s.clearMinutes.median} min (range ${s.clearMinutes.min} to ${s.clearMinutes.max})`);
}

async function main() {
  const prisma = new PrismaClient();
  const rows = await prisma.uploadMetric.findMany();
  print("Sample data (demo sessions)", summarizeMetrics(rows.filter((r) => r.isDemo)));
  print("Real uploads", summarizeMetrics(rows.filter((r) => !r.isDemo)));
  await prisma.$disconnect();
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
