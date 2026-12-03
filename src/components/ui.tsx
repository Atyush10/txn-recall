"use client";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode } from "react";
import type { Category, Confidence } from "@/lib/types";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" };
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = "primary", size = "md", className, ...p }, ref) {
  return (
    <button
      ref={ref}
      {...p}
      className={cx(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-50",
        size === "sm" ? "min-h-9 min-w-9 px-3 text-sm" : "h-10 px-4 text-sm",
        variant === "primary" && "bg-brand text-brand-ink hover:opacity-90",
        variant === "secondary" && "border border-line bg-surface text-ink hover:bg-surface-2",
        variant === "ghost" && "text-muted hover:bg-surface-2 hover:text-ink",
        variant === "danger" && "bg-bad text-bad-ink hover:opacity-90",
        className,
      )}
    />
  );
});

export const Input = forwardRef<HTMLInputElement, InputHTMLAttributes<HTMLInputElement>>(function Input({ className, ...p }, ref) {
  return <input ref={ref} {...p} className={cx("h-10 w-full rounded-lg border border-line bg-surface px-3 text-sm text-ink placeholder:text-muted focus:border-brand", className)} />;
});

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: ReactNode; id: string }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="block text-sm font-medium">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="text-xs text-muted">{hint}</p>}
      {error && <p role="alert" className="text-xs text-bad">{error}</p>}
    </div>
  );
}

export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-2xl border border-line bg-surface p-5", className)}>{children}</section>;
}

export function Alert({ kind = "info", children }: { kind?: "info" | "error" | "success"; children: ReactNode }) {
  return (
    <div role={kind === "error" ? "alert" : "status"} className={cx("rounded-lg px-3 py-2 text-sm", kind === "error" && "bg-bad-soft text-bad", kind === "success" && "bg-good-soft text-good", kind === "info" && "bg-brand-soft text-ink")}>
      {children}
    </div>
  );
}

const CAT_EMOJI: Record<Category, string> = {
  "Food & Dining": "🍽️", Groceries: "🛒", Transport: "🚕", Shopping: "🛍️", "Bills & Utilities": "💡", Rent: "🏠",
  "Entertainment & Subscriptions": "🎬", Health: "💊", Insurance: "🛡️", Travel: "✈️", Education: "🎓", "Personal Care": "💇",
  Investments: "📈", "EMI & Loans": "🏦", Transfers: "🔁", Cash: "💵", "Fees & Charges": "🧾", Income: "💰", Uncategorised: "❔",
};
export const catEmoji = (c: Category) => CAT_EMOJI[c] ?? "•";

export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span className={cx("inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-xs", category === "Uncategorised" ? "bg-warn-soft text-warn" : "bg-surface-2 text-ink")}>
      <span aria-hidden>{catEmoji(category)}</span>
      {category}
    </span>
  );
}

export function ConfidenceDot({ confidence }: { confidence: Confidence }) {
  const label = confidence === "high" ? "Identified" : confidence === "medium" ? "Probably" : "Needs you";
  return (
    <span className="inline-flex items-center gap-1 text-xs text-muted" title={`Confidence: ${confidence}`}>
      <span aria-hidden className={cx("h-2 w-2 rounded-full", confidence === "high" ? "bg-good" : confidence === "medium" ? "bg-warn" : "bg-bad")} />
      {label}
    </span>
  );
}

export const inr = (n: number, opts: { sign?: boolean } = {}) => {
  const s = `₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: Math.abs(n) % 1 ? 2 : 0 })}`;
  return opts.sign ? (n < 0 ? `−${s}` : `+${s}`) : s;
};

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold">
      <span aria-hidden className="grid h-7 w-7 place-items-center rounded-lg bg-brand text-sm text-brand-ink">R</span>
      Recall
    </span>
  );
}
