import type { Metadata } from "next";
import { MotionProvider } from "@/components/motion/primitives";
import { ToastProvider } from "@/components/ui/toast";
import "./globals.css";

export const metadata: Metadata = {
  title: "OpsPilot — AI-Powered Intent-Based Web Operations",
  description:
    "Enterprise fintech command center translating natural language into verified, auditable backend workflows.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark h-full antialiased">
      <body className="min-h-full bg-[#080B12] text-[#F4F7FC] selection:bg-[#3985FF]/30 selection:text-[#F4F7FC]">
        <MotionProvider>
          <ToastProvider>{children}</ToastProvider>
        </MotionProvider>
      </body>
    </html>
  );
}
