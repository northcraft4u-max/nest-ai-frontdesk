import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Nest Workshop Desk — Lakeshore People Academy",
  description: "AI Front Desk & Workshop Coordinator for Lakeshore People Academy, Toronto",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body suppressHydrationWarning className="bg-slate-50 text-slate-900 antialiased">
        {children}
      </body>
    </html>
  );
}