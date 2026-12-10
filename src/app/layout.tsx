import type { Metadata, Viewport } from "next";
import { headers } from "next/headers";
import { Wix_Madefor_Display, Wix_Madefor_Text } from "next/font/google";
import "./globals.css";

// Self-hosted at build time (no third-party font requests; the CSP only allows our own origin)
const display = Wix_Madefor_Display({ subsets: ["latin"], weight: ["500"], variable: "--font-wix-display", display: "swap" });
const text = Wix_Madefor_Text({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-wix-text", display: "swap" });

export const metadata: Metadata = {
  title: "Recall: know what every bank transaction was for",
  description: "Recall decodes UPI narrations and categorises your bank statement, so you can reconcile your month in minutes.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Reading request headers makes every page dynamic, so each response gets its own CSP nonce
  await headers();
  return (
    <html lang="en-IN" className={`${display.variable} ${text.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
