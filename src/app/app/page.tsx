import { redirect } from "next/navigation";
import { Dashboard } from "@/components/Dashboard";
import { currentUser } from "@/server/session";
import { aiConfigured } from "@/server/ai";

export const metadata = { title: "Recall" };

export default async function AppPage() {
  const user = await currentUser();
  if (!user) redirect("/login");
  return <Dashboard user={{ email: user.email, name: user.name, aiEnabled: user.aiEnabled, isDemo: user.isDemo, aiAvailable: aiConfigured() && !user.isDemo }} />;
}
