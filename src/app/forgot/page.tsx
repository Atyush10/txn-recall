import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthForm } from "@/components/AuthForm";
import { currentUser } from "@/server/session";

export default async function Page() {
  if (await currentUser()) redirect("/app");
  return (
    <Suspense>
      <AuthForm mode="forgot" />
    </Suspense>
  );
}
