import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import { Fraunces, Urbanist } from "next/font/google";
import "./globals.css";

// Self-hosted at build time (no third-party font requests; the CSP only allows our own origin)
const display = Fraunces({ subsets: ["latin"], weight: ["600", "700"], variable: "--font-face-display", display: "swap" });
const text = Urbanist({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-face-body", display: "swap" });

export const metadata: Metadata = {
  title: "Recall: know what every bank transaction was for",
  description: "Recall decodes UPI narrations and categorises your bank statement, so you can reconcile your month in minutes.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Reading request headers makes every page dynamic, so each response gets its own CSP nonce
  await headers();
  const day = (await cookies()).get("theme")?.value === "day";
  return (
    <html lang="en-IN" data-theme={day ? "day" : undefined} className={`${display.variable} ${text.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
