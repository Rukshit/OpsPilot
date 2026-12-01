"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Bell,
  Menu,
  Calendar,
  Activity,
  LogOut,
  UserCircle2,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/shared/status-badge";
import type { Profile } from "@/types/opspilot";

interface TopbarProps {
  profile: Profile | null;
  pendingApprovalsCount?: number;
  dbConnected?: boolean;
  onOpenMobileMenu: () => void;
  onSignOut?: () => void;
}

export function Topbar({
  profile,
  pendingApprovalsCount = 0,
  dbConnected = true,
  onOpenMobileMenu,
  onSignOut,
}: TopbarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const router = useRouter();

  const currentDateLabel = new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date());

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    router.push(`/transactions?search=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-slate-800/90 bg-[#080d1a]/90 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3 flex-1 max-w-md">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <form onSubmit={handleSearchSubmit} className="relative flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <Input
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search TXN reference, customer, or status..."
            className="pl-9 bg-slate-900/70 border-slate-800 h-9 text-xs"
            aria-label="Global transaction search"
          />
        </form>
      </div>

      <div className="flex items-center gap-2.5 sm:gap-4">
        <div className="hidden md:flex items-center gap-1.5 rounded-full border border-slate-800 bg-slate-900/70 px-3 py-1 text-xs text-slate-300">
          <Activity
            className={`h-3.5 w-3.5 ${
              dbConnected ? "text-emerald-400" : "text-amber-400"
            }`}
          />
          <span>{dbConnected ? "Operational" : "Setup Pending"}</span>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 text-xs text-slate-400">
          <Calendar className="h-3.5 w-3.5 text-slate-500" />
          <span>{currentDateLabel}</span>
        </div>

        <button
          type="button"
          onClick={() => router.push("/approvals")}
          className="relative rounded-lg border border-slate-800 bg-slate-900/70 p-2 text-slate-300 hover:bg-slate-800 hover:text-white transition-colors cursor-pointer"
          aria-label="Pending approvals notifications"
        >
          <Bell className="h-4 w-4" />
          {pendingApprovalsCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-amber-500 px-1 text-[10px] font-bold text-slate-950">
              {pendingApprovalsCount}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2.5 border-l border-slate-800 pl-3">
          <UserCircle2 className="hidden sm:block h-7 w-7 text-slate-400" />
          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-medium text-slate-100 leading-tight">
              {profile?.full_name ?? "Operations User"}
            </span>
            <span className="text-[11px] text-slate-400 leading-tight">
              {profile?.email ?? "Not signed in"}
            </span>
          </div>
          {profile && <RoleBadge role={profile.role} />}
          {onSignOut && (
            <Button
              variant="ghost"
              size="icon"
              onClick={onSignOut}
              title="Sign out"
              aria-label="Sign out"
            >
              <LogOut className="h-4 w-4 text-slate-400" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
