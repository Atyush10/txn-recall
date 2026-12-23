import type { Metadata, Viewport } from "next";
import { cookies, headers } from "next/headers";
import localFont from "next/font/local";
import "./globals.css";

// Font files live in the repo, so builds never depend on Google Fonts (the CSP only allows our own origin).
// Two files per face, as Google splits them: "latin-ext" carries the ₹ sign, so it must stay.
// The weight ranges are the design's: a "medium" heading deliberately renders at 600, the lightest Fraunces we allow.
const display = localFont({
  src: "./fonts/fraunces-latin.woff2",
  weight: "600 700",
  variable: "--font-face-display",
  display: "swap",
  adjustFontFallback: "Times New Roman",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});
const displayExt = localFont({
  src: "./fonts/fraunces-latin-ext.woff2",
  weight: "600 700",
  variable: "--font-face-display-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});
const text = localFont({
  src: "./fonts/urbanist-latin.woff2",
  weight: "400 600",
  variable: "--font-face-body",
  display: "swap",
  adjustFontFallback: "Arial",
  declarations: [{ prop: "unicode-range", value: "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, U+0329, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD" }],
});
const textExt = localFont({
  src: "./fonts/urbanist-latin-ext.woff2",
  weight: "400 600",
  variable: "--font-face-body-ext",
  display: "swap",
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0100-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+0304, U+0308, U+0329, U+1D00-1DBF, U+1E00-1E9F, U+1EF2-1EFF, U+2020, U+20A0-20AB, U+20AD-20C4, U+2113, U+2C60-2C7F, U+A720-A7FF" }],
});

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
    <html lang="en-IN" data-theme={day ? "day" : undefined} className={[display, displayExt, text, textExt].map((f) => f.variable).join(" ")}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
