"use client";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, type FormEvent } from "react";
import { api } from "@/lib/client/api";
import { Alert, Button, Field, Input, Logo, cx } from "./ui";

type Mode = "login" | "signup" | "forgot" | "reset" | "verify" | "resend";

/** The product's one-line promise, set beside the form at desktop widths. It is the sign-up subtitle, so that screen shows it once. */
const PROMISE = "Your statements are encrypted and never shared";


const TITLES: Record<Mode, [string, string]> = {
  login: ["Welcome back", "Sign in to reconcile your statements"],
  signup: ["Create your account", PROMISE],
  forgot: ["Reset your password", "We’ll email you a link"],
  reset: ["Choose a new password", "You’ll be signed in afterwards"],
  verify: ["Confirm your email", "Enter the password you chose when signing up to finish"],
  resend: ["Didn’t get the email?", "We’ll send instructions to finish your signup"],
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
    <main className="grid min-h-dvh grid-rows-[auto_1fr] lg:grid-cols-2 lg:grid-rows-1">
      {/* At desktop widths the left half is the landing's photograph under fog, with the promise set on its palest part */}
      <div className="auth-panel relative isolate flex flex-col justify-between gap-10 overflow-hidden px-4 py-4 sm:px-6 lg:px-16 lg:py-10">
        <figure aria-hidden className="auth-panel__photo">
          <img src="/photos/vallee-brouillard-1920.jpg" width={1920} height={1254} alt="" />
        </figure>
        <Link href="/" aria-label="Recall home" className="inline-flex min-h-11 items-center self-start rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">
          <Logo />
        </Link>
        <div className="hidden space-y-6 lg:block">
          <p className="max-w-[14ch] text-balance text-[length:var(--text-section)] leading-[1.08] tracking-[var(--tracking-display)] text-ink [font-family:var(--font-display)]">{PROMISE}</p>
          <p data-credits className="text-sm text-ink-2">
            Photograph: <a href="https://commons.wikimedia.org/wiki/File:Vallee-brouillard.jpg" className="underline underline-offset-2">Thomas Bresson</a> (CC BY 3.0, Wikimedia Commons)
          </p>
        </div>
      </div>
      <div className="flex items-center justify-center bg-surface px-4 py-10 sm:px-6 lg:px-16 lg:py-16">
        <div className="flex w-full max-w-[30rem] flex-col gap-6">
          <div className="space-y-2">
            <h1 className="text-[length:var(--text-2xl)] leading-[1.15]">{title}</h1>
            <p className={cx("text-base text-muted", sub === PROMISE && "lg:hidden")}>{sub}</p>
          </div>
          {params.get("expired") && mode === "login" && <Alert>Your session ended. Please sign in again.</Alert>}
          {mode === "verify" && !params.get("token") && <Alert kind="error">This page needs the link from your confirmation email.</Alert>}
          {error && <Alert kind="error">{error}</Alert>}
          {done ? (
            <Alert kind="success">{done}</Alert>
          ) : (
            <form onSubmit={onSubmit} className="space-y-4">
              {mode === "signup" && (
                <Field id="name" label="Name (optional)">
                  <Input id="name" name="name" autoComplete="name" maxLength={60} size_="lg" />
                </Field>
              )}
              {mode !== "reset" && mode !== "verify" && (
                <Field id="email" label="Email">
                  <Input id="email" name="email" type="email" required autoComplete="email" maxLength={254} size_="lg" />
                </Field>
              )}
              {mode !== "forgot" && mode !== "resend" && (
                <Field id="password" label={mode === "reset" ? "New password" : "Password"} hint={mode === "login" || mode === "verify" ? undefined : "At least 10 characters. A short phrase works well."}>
                  <Input id="password" name="password" type="password" required minLength={mode === "login" || mode === "verify" ? 1 : 10} maxLength={128} autoComplete={mode === "login" || mode === "verify" ? "current-password" : "new-password"} aria-describedby={mode === "login" || mode === "verify" ? undefined : "password-hint"} size_="lg" />
                </Field>
              )}
              {mode === "reset" && (
                <Field id="confirm" label="Confirm new password">
                  <Input id="confirm" name="confirm" type="password" required minLength={10} maxLength={128} autoComplete="new-password" size_="lg" />
                </Field>
              )}
              {mode === "signup" && (
                <div className="space-y-2 pt-2 text-sm text-ink-2">
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
                    <input type="checkbox" name="privacy" required className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed disabled:opacity-55" />
                    <span>I&rsquo;ve read the <Link href="/terms" className="text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]" target="_blank" rel="noopener noreferrer">terms</Link> and <Link href="/privacy" className="text-brand underline underline-offset-2 hover:text-brand-hi active:text-ink rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]" target="_blank" rel="noopener noreferrer">privacy notice<span className="sr-only"> (opens in a new tab)</span></Link> and agree to Recall processing my statements to categorise my spending.</span>
                  </label>
                  <label className="flex min-h-11 cursor-pointer items-start gap-3 py-1">
                    <input type="checkbox" name="adult" required className="mt-1 h-5 w-5 shrink-0 cursor-pointer accent-brand disabled:cursor-not-allowed disabled:opacity-55" />
                    <span>I&rsquo;m 18 or older.</span>
                  </label>
                </div>
              )}
              <div className="pt-2">
                <Button type="submit" size="lg" className="w-full" disabled={busy} aria-busy={busy || undefined}>
                  {busy ? "Please wait…" : { login: "Sign in", signup: "Create account", forgot: "Send reset link", reset: "Set password", verify: "Confirm and sign in", resend: "Send instructions" }[mode]}
                </Button>
              </div>
            </form>
          )}
          {mode === "login" && <p className="text-sm text-muted">Just signed up? Open the confirmation link in your email first.</p>}
          <div className="flex flex-wrap justify-between gap-x-6 text-sm">
            {mode === "login" ? (
              <>
                <Link href="/signup" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline active:text-ink-2 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">Create account</Link>
                <Link href="/forgot" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline active:text-ink-2 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">Forgot password?</Link>
              </>
            ) : mode === "signup" ? (
              <>
                <Link href="/login" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline active:text-ink-2 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">Back to sign in</Link>
                <Link href="/verify" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline active:text-ink-2 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">Didn&rsquo;t get the email?</Link>
              </>
            ) : (
              <Link href="/login" className="inline-flex min-h-11 items-center text-muted underline-offset-4 hover:text-ink hover:underline active:text-ink-2 rounded-[var(--radius-inner)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[color:var(--color-focus)]">Back to sign in</Link>
            )}
          </div>
        </div>
      </div>
    </main>
  );
}
