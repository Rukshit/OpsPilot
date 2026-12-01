"use client";

import { useState } from "react";
import { Sidebar } from "@/components/layout/sidebar";
import { Topbar } from "@/components/layout/topbar";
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

  return (
    <div className="flex h-screen w-full overflow-hidden bg-[#060a13] text-slate-100">
      <Sidebar
        pendingApprovalsCount={pendingApprovalsCount}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
      />
      <div className="flex flex-1 flex-col min-w-0 overflow-hidden">
        <Topbar
          profile={profile}
          pendingApprovalsCount={pendingApprovalsCount}
          dbConnected={dbConnected}
          onOpenMobileMenu={() => setMobileOpen(true)}
          onSignOut={onSignOut}
        />
        <main className="flex-1 overflow-y-auto p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
