"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client/api";
import { Alert, Button, Card, Field, Input, Logo } from "./ui";

type Mode = "login" | "signup" | "forgot" | "reset" | "verify" | "resend";

const TITLES: Record<Mode, [string, string]> = {
  login: ["Welcome back", "Sign in to reconcile your statements"],
  signup: ["Create your account", "Your statements are encrypted and never shared"],
  forgot: ["Reset your password", "We'll email you a link"],
  reset: ["Choose a new password", "You'll be signed in afterwards"],
  verify: ["Confirm your email", "Enter the password you chose when signing up to finish"],
  resend: ["Didn't get the email?", "We'll send instructions to finish your signup"],
};

export function AuthForm({ mode }: { mode: Mode }) {
  const router = useRouter();
  const params = useSearchParams();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState<string | null>(null);

  async function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    try {
      if (mode === "login") await api("/api/auth/login", { method: "POST", json: { email: f.get("email"), password: f.get("password") } });
      if (mode === "signup") {
        const r = await api<{ message: string }>("/api/auth/signup", {
          method: "POST",
          json: { name: f.get("name") || undefined, email: f.get("email"), password: f.get("password"), acceptPrivacy: f.get("privacy") === "on", confirmAdult: f.get("adult") === "on" },
        });
        setDone(r.message);
        return;
      }
      if (mode === "resend") {
        const r = await api<{ message: string }>("/api/auth/resend", { method: "POST", json: { email: f.get("email") } });
        setDone(r.message);
        return;
      }
      if (mode === "verify") await api("/api/auth/verify", { method: "POST", json: { token: params.get("token") ?? "", password: f.get("password") } });
      if (mode === "forgot") {
        const r = await api<{ message: string }>("/api/auth/forgot", { method: "POST", json: { email: f.get("email") } });
        setDone(r.message);
        return;
      }
      if (mode === "reset") {
        if (f.get("password") !== f.get("confirm")) throw new Error("Passwords don't match");
        await api("/api/auth/reset", { method: "POST", json: { token: params.get("token") ?? "", password: f.get("password") } });
      }
      router.replace("/app");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setBusy(false);
    }
  }

  const [title, sub] = TITLES[mode];
  return (
    <main className="mx-auto flex min-h-screen max-w-md flex-col justify-center gap-6 px-4 py-10">
      <Link href="/" className="self-start"><Logo /></Link>
      <Card className="space-y-5 p-6">
        <div>
          <h1 className="text-xl font-semibold">{title}</h1>
          <p className="mt-1 text-sm text-muted">{sub}</p>
        </div>
        {params.get("expired") && mode === "login" && <Alert>Your session ended. Please sign in again.</Alert>}
        {mode === "login" && <p className="text-xs text-muted">Just signed up? Open the confirmation link in your email first.</p>}
        {mode === "verify" && !params.get("token") && <Alert kind="error">This page needs the link from your confirmation email.</Alert>}
        {error && <Alert kind="error">{error}</Alert>}
        {done ? (
          <Alert kind="success">{done}</Alert>
        ) : (
          <form onSubmit={onSubmit} className="space-y-4">
            {mode === "signup" && (
              <Field id="name" label="Name (optional)">
                <Input id="name" name="name" autoComplete="name" maxLength={60} />
              </Field>
            )}
            {mode !== "reset" && mode !== "verify" && (
              <Field id="email" label="Email">
                <Input id="email" name="email" type="email" required autoComplete="email" maxLength={254} />
              </Field>
            )}
            {mode !== "forgot" && mode !== "resend" && (
              <Field id="password" label={mode === "reset" ? "New password" : "Password"} hint={mode === "login" || mode === "verify" ? undefined : "At least 10 characters. A short phrase works well."}>
                <Input id="password" name="password" type="password" required minLength={mode === "login" || mode === "verify" ? 1 : 10} maxLength={128} autoComplete={mode === "login" || mode === "verify" ? "current-password" : "new-password"} aria-describedby={mode === "login" || mode === "verify" ? undefined : "password-hint"} />
              </Field>
            )}
            {mode === "reset" && (
              <Field id="confirm" label="Confirm new password">
                <Input id="confirm" name="confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" />
              </Field>
            )}
            {mode === "signup" && (
              <div className="space-y-2 text-sm">
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="privacy" required className="mt-1" />
                  <span>I've read the <Link href="/terms" className="text-brand underline" target="_blank" rel="noopener noreferrer">terms</Link> and <Link href="/privacy" className="text-brand underline" target="_blank" rel="noopener noreferrer">privacy notice<span className="sr-only"> (opens in a new tab)</span></Link> and agree to Recall processing my statements to categorise my spending.</span>
                </label>
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="adult" required className="mt-1" />
                  <span>I'm 18 or older.</span>
                </label>
              </div>
            )}
            <Button type="submit" className="w-full" disabled={busy}>
              {busy ? "Please wait…" : { login: "Sign in", signup: "Create account", forgot: "Send reset link", reset: "Set password", verify: "Confirm and sign in", resend: "Send instructions" }[mode]}
            </Button>
          </form>
        )}
        <div className="flex justify-between text-sm text-muted">
          {mode === "login" ? (
            <>
              <Link href="/signup" className="hover:text-ink">Create account</Link>
              <Link href="/forgot" className="hover:text-ink">Forgot password?</Link>
            </>
          ) : mode === "signup" ? (
            <>
              <Link href="/login" className="hover:text-ink">Back to sign in</Link>
              <Link href="/verify" className="hover:text-ink">Didn't get the email?</Link>
            </>
          ) : (
            <Link href="/login" className="hover:text-ink">Back to sign in</Link>
          )}
        </div>
      </Card>
    </main>
  );
}
