"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
import { PageTransition } from "@/components/motion/primitives";
import type { Profile } from "@/types/opspilot";

interface AppShellProps {
  children: React.ReactNode;
  profile: Profile | null;
  pendingApprovalsCount?: number;
  dbConnected?: boolean;
  onSignOut?: () => void;
}

export function AppShell({
  children,
  profile,
  pendingApprovalsCount = 0,
  dbConnected = true,
  onSignOut,
}: AppShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  return (
    <div className="relative flex h-screen w-full overflow-hidden bg-[#080B12] text-[#F4F7FC]">
      <Sidebar
        profile={profile}
        pendingApprovalsCount={pendingApprovalsCount}
        collapsed={collapsed}
        onToggleCollapse={() => setCollapsed((c) => !c)}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="relative flex flex-1 flex-col min-w-0 overflow-hidden">
        <div className="pointer-events-none absolute inset-0 ops-grid-bg opacity-35" />
        <div className="pointer-events-none absolute -top-24 right-1/4 h-72 w-72 rounded-full bg-[#3985FF]/8 blur-[120px]" />

        <div className="relative z-10 flex flex-1 flex-col min-h-0">
          <Topbar
            profile={profile}
            pendingApprovalsCount={pendingApprovalsCount}
            dbConnected={dbConnected}
            onOpenMobileMenu={() => setMobileOpen(true)}
            onSignOut={onSignOut}
          />
          <main className="flex-1 overflow-y-auto p-4 lg:p-6">
            <PageTransition>{children}</PageTransition>
          </main>
        </div>
      </div>
    </div>
  );
}
