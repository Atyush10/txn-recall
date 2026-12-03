import { Suspense } from "react";
import { AuthForm } from "@/components/AuthForm";

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token } = await searchParams;
  return (
    <Suspense>
      <AuthForm mode={token ? "verify" : "resend"} />
    </Suspense>
  );
}
