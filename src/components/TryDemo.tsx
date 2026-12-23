"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/client/api";

/** Creates a throwaway account holding the fictional sample month, then opens the app. */
export function TryDemo({ className = "btn" }: { className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function start() {
    setBusy(true);
    setError("");
    try {
      await api("/api/demo", { method: "POST" });
      router.push("/app");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Couldn't start the sample");
      setBusy(false);
    }
  }
  return (
    <>
      <button type="button" className={className} onClick={start} disabled={busy} aria-busy={busy || undefined}>
        {busy ? "Preparing the sample…" : "Try with a sample statement"}
      </button>
      {error && <p role="alert" className="demo-error">{error}</p>}
    </>
  );
}
