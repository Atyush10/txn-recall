"use client";
import { forwardRef, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from "react";
import type { Category, Enriched } from "@/lib/types";
import { bucketOf } from "@/lib/engine/enrich";

export function cx(...c: (string | false | null | undefined)[]) {
  return c.filter(Boolean).join(" ");
}

/**
 * Dusk controls: pills. One filled primary per screen (periwinkle on accent-ink); secondaries are a ghost pill.
 * Sizes: sm 36px with a 44px hit target (app UI), md 40px (app UI), lg 48px (marketing and auth forms).
 * All eight states: default, hover, focus-visible (global ring, instant), active, disabled, busy (aria-busy), and the
 * form-level error/success live in <Alert>.
 */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger"; size?: "sm" | "md" | "lg" };
export const Button = forwardRef<HTMLButtonElement, BtnProps>(function Button({ variant = "primary", size = "md", className, type, ...p }, ref) {
  return (
    <button
      ref={ref}
      type={type ?? "button"}
      {...p}
      className={cx(
        "relative inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-[var(--radius-pill)] font-medium",
        "transition-[background-color,color,transform] duration-200 ease-out active:translate-y-px",
        "disabled:cursor-not-allowed disabled:opacity-55 disabled:active:translate-y-0 aria-busy:cursor-progress",
        size === "sm" && "min-h-9 px-4 text-sm after:absolute after:-inset-1 after:content-['']",
        size === "md" && "min-h-10 px-6 text-sm",
        size === "lg" && "min-h-12 px-6 text-base",
        variant === "primary" && "bg-brand text-brand-ink shadow-[inset_0_1px_0_color-mix(in_oklab,var(--color-light)_35%,transparent)] hover:bg-brand-hi",
        variant === "secondary" && "border border-line bg-[color-mix(in_oklab,var(--color-light)_4%,transparent)] text-ink hover:bg-surface-2",
        variant === "ghost" && "text-ink-2 hover:bg-surface-2 hover:text-ink",
        variant === "danger" && "border border-bad text-bad hover:bg-bad-soft",
        className,
      )}
    />
  );
});

/** Fields: edge in --color-muted (3:1 or better), filled a step off the surface, focus as an inset outline (never a border change). */
type InputProps = InputHTMLAttributes<HTMLInputElement> & { size_?: "md" | "lg" };
export const Input = forwardRef<HTMLInputElement, InputProps>(function Input({ className, size_ = "md", ...p }, ref) {
  return (
    <input
      ref={ref}
      {...p}
      className={cx(
        "w-full rounded-[var(--radius-inner)] border border-muted bg-bg px-3 text-ink placeholder:text-muted",
        "outline-2 -outline-offset-2 outline-transparent focus-visible:outline-[color:var(--color-focus)]",
        "aria-invalid:border-bad disabled:cursor-not-allowed disabled:opacity-55",
        size_ === "lg" ? "min-h-12 text-base" : "min-h-10 text-sm",
        className,
      )}
    />
  );
});

/**
 * Select: the native arrow is replaced (appearance: none) by our own chevron, so it sits centred with room
 * inside pills and rounded fields instead of jamming against the edge. Keyboard and screen-reader behaviour
 * stay native. `shape="pill"` for compact toolbar selects, `size_="lg"` for 48px form fields.
 */
type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & { shape?: "field" | "pill"; size_?: "md" | "lg"; wrapperClassName?: string };
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ className, wrapperClassName, shape = "field", size_ = "md", children, ...p }, ref) {
  return (
    <span className={cx("relative inline-grid", wrapperClassName)}>
      <select
        ref={ref}
        {...p}
        className={cx(
          "w-full appearance-none border border-muted bg-bg text-ink",
          // Pills sit in tight toolbars (the phone header), so they run slimmer below sm; fields keep full room.
          shape === "pill" ? "pl-3 pr-8 sm:pl-4 sm:pr-10" : "pl-4 pr-10",
          "outline-2 -outline-offset-2 outline-transparent focus-visible:outline-[color:var(--color-focus)]",
          "cursor-pointer disabled:cursor-not-allowed disabled:opacity-55",
          shape === "pill" ? "rounded-[var(--radius-pill)]" : "rounded-[var(--radius-inner)]",
          size_ === "lg" ? "min-h-12 text-base" : "min-h-10 text-sm",
          className,
        )}
      >
        {children}
      </select>
      <svg aria-hidden viewBox="0 0 16 16" className={cx("pointer-events-none absolute top-1/2 h-4 w-4 -translate-y-1/2 text-muted", shape === "pill" ? "right-3 sm:right-4" : "right-4")}>
        <path d="M4 6l4 4 4-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </span>
  );
});

export function Field({ label, hint, error, children, id }: { label: string; hint?: string; error?: string; children: ReactNode; id: string }) {
  return (
    <div className="space-y-2">
      <label htmlFor={id} className="block text-sm font-medium text-ink-2">{label}</label>
      {children}
      {hint && !error && <p id={`${id}-hint`} className="min-h-[1lh] text-sm text-muted">{hint}</p>}
      {error && <p role="alert" className="text-sm text-bad">{error}</p>}
    </div>
  );
}

/** One containment layer: a slate card with a hairline. Never put a Card inside a Card. */
export function Card({ children, className }: { children: ReactNode; className?: string }) {
  return <section className={cx("rounded-[var(--radius-card)] border border-line bg-surface p-6", className)}>{children}</section>;
}

export function Alert({ kind = "info", children }: { kind?: "info" | "error" | "success"; children: ReactNode }) {
  return (
    <div
      role={kind === "error" ? "alert" : "status"}
      className={cx(
        "rounded-[var(--radius-inner)] px-4 py-3 text-sm",
        kind === "error" && "bg-bad-soft text-ink",
        kind === "success" && "bg-good-soft text-ink",
        kind === "info" && "bg-surface-2 text-ink",
      )}
    >
      {children}
    </div>
  );
}

/** A category is a word, never an emoji icon (gate 30a). Uncategorised is "open", so it takes the apricot signal. */
export function CategoryBadge({ category }: { category: Category }) {
  return (
    <span
      className={cx(
        "inline-flex items-center whitespace-nowrap rounded-[var(--radius-pill)] border px-2 py-0.5 text-sm",
        category === "Uncategorised" ? "border-warn text-warn" : "border-line text-ink-2",
      )}
    >
      {category}
    </span>
  );
}

/** A line's status in the shared buckets (bucketOf): green when done, amber while it still needs the person. No dot. */
export function StatusLabel({ txn }: { txn: Enriched }) {
  const b = bucketOf(txn);
  const label = b === "auto" ? "Auto-done" : b === "tagged" ? "Tagged by you" : txn.confidence === "medium" ? "Probably" : "Needs you";
  return <span className={cx("text-sm", b === "review" ? "text-warn" : "text-good")}>{label}</span>;
}

export const inr = (n: number, opts: { sign?: boolean } = {}) => {
  const s = `₹${Math.abs(n).toLocaleString("en-IN", { maximumFractionDigits: Math.abs(n) % 1 ? 2 : 0 })}`;
  return opts.sign ? (n < 0 ? `−${s}` : `+${s}`) : s;
};

/** The Recall mark: a string tied in a loop (the old way to remember); the line leaves the loop decoded, in green. */
export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg aria-hidden width={size} height={size} viewBox="0 0 64 64" fill="none" strokeWidth={6} strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
      <path d="M6 44 H24 C33 44 40 37 40 28 C40 20 35 15 29 15 C22 15 18 21 18 28 C18 37 25 44 34 44" stroke="currentColor" />
      <path d="M34 44 H58" stroke="var(--color-accent)" />
    </svg>
  );
}

export function Logo() {
  return (
    <span className="inline-flex items-center gap-2 font-semibold text-ink [font-family:var(--font-display)]">
      <Mark />
      Recall
    </span>
  );
}
