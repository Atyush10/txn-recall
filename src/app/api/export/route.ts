import { userRoute } from "@/server/http";
import { loadEnriched } from "@/server/repo";

/** Neutralises spreadsheet formula injection (=, +, -, @, tab, CR at the start of a text cell). */
const cell = (v: string) => {
  const s = /^[=+\-@\t\r]/.test(v) ? `'${v}` : v;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export const GET = userRoute(async (_req, user) => {
  const { txns } = await loadEnriched(user.id);
  const header = "Date,Description,Category,Amount (INR),Direction,Confidence,Source,Your note,Bank narration";
  const lines = txns.map((t) =>
    [t.date, cell(t.description), cell(t.category), Math.abs(t.amount).toFixed(2), t.amount < 0 ? "Debit" : "Credit", t.confidence, t.source, cell(t.userNote ?? ""), cell(t.narration)].join(","),
  );
  return new Response("\uFEFF" + [header, ...lines].join("\r\n"), {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="recall-export-${new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10)}.csv"`,
    },
  });
});
