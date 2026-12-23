"use client";
import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { FEATURE_BUDGETS } from "@/lib/features";
import { api } from "@/lib/client/api";
import { CATEGORIES, NON_SPEND, type Category } from "@/lib/types";
import type { AppData, Me } from "../Dashboard";
import { Alert, Button, Card, Field, Input, cx, inr } from "../ui";

export function Settings({ user, setUser, data, onChanged }: { user: Me; setUser: (u: Me) => void; data: AppData; onChanged: () => Promise<void> }) {
  const router = useRouter();
  const [msg, setMsg] = useState<{ kind: "error" | "success"; text: string } | null>(null);
  const ok = (text: string) => setMsg({ kind: "success", text });
  const fail = (e: unknown) => setMsg({ kind: "error", text: e instanceof Error ? e.message : "Something went wrong" });

  async function saveBudget(category: Category, value: string) {
    const amount = value.trim() === "" ? 0 : Number(value);
    if (!Number.isFinite(amount) || amount < 0) return fail(new Error("Enter a valid budget"));
    try {
      await api("/api/budgets", { method: "PUT", json: { category, amount } });
      await onChanged();
      ok(`Budget for ${category} ${amount ? `set to ${inr(amount)}` : "removed"}.`);
    } catch (e) { fail(e); }
  }

  async function toggleAi(enabled: boolean) {
    if (enabled && !window.confirm("Send the narration text and amount of transactions we couldn't identify to Anthropic's Claude API (may be processed outside India) to get suggestions? Account numbers are masked. You can turn this off any time.")) return;
    try {
      await api("/api/me", { method: "PATCH", json: { aiEnabled: enabled } });
      setUser({ ...user, aiEnabled: enabled });
      await onChanged();
      ok(enabled ? "AI suggestions turned on." : "AI suggestions turned off and stored suggestions deleted.");
    } catch (e) { fail(e); }
  }

  async function runAi() {
    try {
      const r = await api<{ labelled: number }>("/api/ai/enrich", { method: "POST" });
      await onChanged();
      ok(`AI suggested labels for ${r.labelled} transactions. They’re marked “Probably”. Confirm them in Review.`);
    } catch (e) { fail(e); }
  }

  async function deleteRule(id: string) {
    try {
      await api(`/api/rules/${encodeURIComponent(id)}`, { method: "DELETE" });
      await onChanged();
      ok("Rule removed.");
    } catch (e) { fail(e); }
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    try {
      await api("/api/auth/password", { method: "POST", json: { current: f.get("current"), next: f.get("next") } });
      form.reset();
      ok("Password changed. Other devices have been signed out.");
    } catch (err) { fail(err); }
  }

  async function deleteAccount(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    try {
      await api("/api/account", { method: "DELETE", json: { password: f.get("password"), confirm: f.get("confirm") } });
      router.replace("/?deleted=1");
      router.refresh();
    } catch (err) { fail(err); }
  }

  const budgetable = CATEGORIES.filter((c) => !NON_SPEND.includes(c) && c !== "Uncategorised");

  return (
    <div className="space-y-6">
      <h1 className="max-w-none text-2xl font-medium">Settings</h1>
      {msg && <Alert kind={msg.kind}>{msg.text}</Alert>}

      <div className={cx("grid items-start gap-6", FEATURE_BUDGETS && "lg:grid-cols-2")}>
        {FEATURE_BUDGETS && <Card>
          <h2 className="max-w-none text-lg font-medium">Monthly budgets</h2>
          <p className="mt-1 text-sm text-muted">Leave blank for no budget. Press Enter or leave the field to save.</p>
          <ul className="mt-4 divide-y divide-line border-t border-line">
            {budgetable.map((c) => (
              <li key={c} className="flex items-center gap-3 py-2">
                <label htmlFor={`b-${c}`} className="min-w-0 flex-1 text-sm">{c}</label>
                <div className="w-32 shrink-0">
                  <Input
                    key={`${c}-${data.budgets[c] ?? ""}`}
                    id={`b-${c}`}
                    name={`budget-${c}`}
                    type="number"
                    min="0"
                    step="100"
                    inputMode="numeric"
                    className="text-right tabular"
                    defaultValue={data.budgets[c] ?? ""}
                    onBlur={(e) => { if (String(data.budgets[c] ?? "") !== e.target.value) void saveBudget(c, e.target.value); }}
                    onKeyDown={(e) => { if (e.key === "Enter") (e.target as HTMLInputElement).blur(); }}
                  />
                </div>
              </li>
            ))}
          </ul>
        </Card>}

        <div className="space-y-6">
          <Card>
            <h2 className="max-w-none text-lg font-medium">Your rules</h2>
            <p className="mt-1 text-sm text-muted">Created when you choose “remember for every payment”. Removing a rule doesn’t touch one-off edits.</p>
            <ul className="mt-4 divide-y divide-line border-t border-line text-sm">
              {data.rules.map((r) => (
                <li key={r.id} className="flex items-center gap-3 py-2">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{r.description}</span>
                    <span className="mt-1 flex flex-wrap gap-x-3 text-muted">
                      <span className="min-w-0 truncate">{r.payeeLabel}</span>
                      <span>{r.category}</span>
                    </span>
                  </span>
                  <Button size="sm" variant="ghost" onClick={() => deleteRule(r.id)} aria-label={`Remove rule ${r.description}`}>Remove</Button>
                </li>
              ))}
              {!data.rules.length && <li className="py-4 text-muted">No rules yet.</li>}
            </ul>
          </Card>

          <Card className="space-y-3">
            <h2 className="max-w-none text-lg font-medium">AI suggestions</h2>
            {user.aiAvailable ? (
              <>
                <p className="text-sm text-muted">Optional. Sends only the narration (account numbers masked) and amount of lines we couldn’t identify to Claude. Off by default.</p>
                <label className="flex min-h-11 cursor-pointer items-center gap-3 text-sm">
                  <input type="checkbox" checked={user.aiEnabled} onChange={(e) => toggleAi(e.target.checked)} className="h-5 w-5 shrink-0 accent-[var(--color-accent)]" />
                  Use AI for transactions the rules engine can’t identify
                </label>
                {user.aiEnabled && <Button size="sm" variant="secondary" onClick={runAi}>Suggest labels for unknowns now</Button>}
              </>
            ) : (
              <p className="text-sm text-muted">{user.isDemo ? "Off for sample data. AI is never used on the demo." : "Not configured on this server."}</p>
            )}
          </Card>

          <Card className="space-y-3">
            <h2 className="max-w-none text-lg font-medium">Your data</h2>
            <p className="text-sm text-muted">Download everything as a spreadsheet: for Excel, your CA or a reimbursement claim.</p>
            <a href="/api/export" className="inline-flex min-h-10 items-center rounded-[var(--radius-pill)] border border-line bg-[color-mix(in_oklab,var(--color-light)_4%,transparent)] px-6 text-sm font-medium text-ink transition-colors duration-200 hover:bg-surface-2 active:translate-y-px">Export CSV</a>
          </Card>
        </div>
      </div>

      {user.isDemo ? (
        <p className="text-sm text-muted">This is a sample account with fictional data. It and everything in it are deleted automatically within 24 hours.</p>
      ) : (
      <div className="grid items-start gap-6 lg:grid-cols-2">
        <Card>
          <h2 className="max-w-none text-lg font-medium">Change password</h2>
          <form onSubmit={changePassword} className="mt-4 space-y-4">
            <Field id="cur" label="Current password"><Input id="cur" name="current" type="password" required autoComplete="current-password" /></Field>
            <Field id="nxt" label="New password" hint="At least 10 characters"><Input id="nxt" name="next" type="password" required minLength={10} maxLength={128} autoComplete="new-password" /></Field>
            <Button type="submit">Change password</Button>
          </form>
        </Card>
        <Card className="border-bad/40">
          <h2 className="max-w-none text-lg font-medium text-bad">Delete account</h2>
          <p className="mt-1 text-sm text-muted">Permanently erases your account and every statement, transaction, rule, note and budget. This can’t be undone.</p>
          <form onSubmit={deleteAccount} className="mt-4 space-y-4">
            <Field id="dpw" label="Password"><Input id="dpw" name="password" type="password" required autoComplete="current-password" /></Field>
            <Field id="dcf" label="Type “DELETE” to confirm"><Input id="dcf" name="confirm" required pattern="DELETE" title="Type DELETE in capitals" autoComplete="off" /></Field>
            <Button type="submit" variant="danger">Delete my account</Button>
          </form>
        </Card>
      </div>
      )}
      {!user.isDemo && <p className="text-sm text-muted">Signed in as {user.email}</p>}
    </div>
  );
}
