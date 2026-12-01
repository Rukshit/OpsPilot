import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpsPilot — AI-Powered Intent-Based Web Operations",
  description:
    "Enterprise fintech operations platform translating natural language into verified, auditable backend workflows.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#060a13] text-slate-100 selection:bg-blue-500/30 selection:text-blue-100">
        {children}
      </body>
    </html>
  );
}
