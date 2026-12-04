"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  Search,
  Bell,
  Menu,
  Calendar,
  Activity,
  LogOut,
  ChevronRight,
} from "lucide-react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { RoleBadge } from "@/components/shared/status-badge";
import type { Profile } from "@/types/opspilot";

const ROUTE_TITLES: Array<{ prefix: string; title: string }> = [
  { prefix: "/overview", title: "Overview" },
  { prefix: "/transactions", title: "Transactions" },
  { prefix: "/command-center", title: "AI Command Center" },
  { prefix: "/workflows/", title: "Workflow Detail" },
  { prefix: "/workflows", title: "Workflow History" },
  { prefix: "/approvals", title: "Approvals" },
  { prefix: "/audit-logs", title: "Audit Logs" },
  { prefix: "/settings", title: "Settings" },
];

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
  const [currentDateLabel, setCurrentDateLabel] = useState("");
  const searchInputRef = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const pathname = usePathname();

  // Safe client-only IST date initialization to prevent SSR/client hydration mismatch (#418)
  useEffect(() => {
    const formatted = new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      day: "2-digit",
      month: "short",
      year: "numeric",
    }).format(new Date());
    const id = requestAnimationFrame(() => setCurrentDateLabel(formatted));
    return () => cancelAnimationFrame(id);
  }, []);

  // Keyboard shortcut: '/' or Cmd/Ctrl+K focuses search
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditing =
        target?.tagName === "INPUT" ||
        target?.tagName === "TEXTAREA" ||
        target?.isContentEditable;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        searchInputRef.current?.focus();
      } else if (!isEditing && e.key === "/") {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, []);

  const currentSection =
    ROUTE_TITLES.find((r) => pathname.startsWith(r.prefix))?.title ?? "Console";

  const initials = (profile?.full_name ?? "Ops User")
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed) return;
    router.push(`/transactions?search=${encodeURIComponent(trimmed)}`);
  };

  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-4 border-b border-[#6592D6]/15 bg-[#080B12]/90 px-4 backdrop-blur-md lg:px-6">
      <div className="flex items-center gap-3 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileMenu}
          className="rounded-lg p-2 text-[#9AA9BD] hover:bg-[#151F30] hover:text-[#F4F7FC] lg:hidden cursor-pointer"
          aria-label="Open navigation menu"
        >
          <Menu className="h-5 w-5" />
        </button>

        <div className="hidden sm:flex items-center gap-1.5 text-xs">
          <span className="font-medium text-[#9AA9BD]">OpsPilot</span>
          <ChevronRight className="h-3.5 w-3.5 text-[#66768D]" />
          <span className="font-semibold text-[#F4F7FC] truncate">
            {currentSection}
          </span>
        </div>
      </div>

      <form
        onSubmit={handleSearchSubmit}
        className="relative flex-1 max-w-sm lg:max-w-md"
      >
        <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#66768D]" />
        <Input
          ref={searchInputRef}
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search TXN reference, customer, or status..."
          className="h-9 rounded-xl bg-[#101725]/90 pl-9 pr-12 text-xs"
          aria-label="Global transaction search"
        />
        <kbd className="pointer-events-none absolute right-2.5 top-1/2 hidden -translate-y-1/2 rounded border border-[#6592D6]/20 bg-[#151F30] px-1.5 py-0.5 font-mono text-[10px] text-[#9AA9BD] sm:inline-block">
          /
        </kbd>
      </form>

      <div className="flex items-center gap-2.5 sm:gap-3.5">
        <div
          className="hidden md:flex items-center gap-1.5 rounded-full border border-[#6592D6]/20 bg-[#101725] px-3 py-1 text-xs text-[#9AA9BD]"
          title={dbConnected ? "Supabase PostgreSQL connected" : "Setup pending"}
        >
          <Activity
            className={`h-3.5 w-3.5 ${
              dbConnected ? "text-[#21C78A]" : "text-[#F2B84B]"
            }`}
          />
          <span className="text-[#F4F7FC]">
            {dbConnected ? "Operational" : "Setup Pending"}
          </span>
        </div>

        <div className="hidden xl:flex items-center gap-1.5 text-xs text-[#9AA9BD] min-w-[104px]">
          <Calendar className="h-3.5 w-3.5 text-[#66768D]" />
          <span className="tabular-nums">{currentDateLabel || "—"}</span>
        </div>

        <button
          type="button"
          onClick={() => router.push("/approvals")}
          className="relative rounded-xl border border-[#6592D6]/20 bg-[#101725] p-2 text-[#9AA9BD] transition-colors hover:border-[#65B7FF]/35 hover:bg-[#151F30] hover:text-[#F4F7FC] cursor-pointer"
          aria-label="Pending approvals notifications"
          title="Pending approvals"
        >
          <Bell className="h-4 w-4" />
          {pendingApprovalsCount > 0 && (
            <span className="absolute -right-1 -top-1 flex h-4 min-w-4 items-center justify-center rounded-full bg-[#F2B84B] px-1 text-[10px] font-bold text-[#080B12]">
              {pendingApprovalsCount}
            </span>
          )}
        </button>

        <div className="flex items-center gap-2.5 border-l border-[#6592D6]/15 pl-3">
          <div className="hidden sm:flex h-8 w-8 items-center justify-center rounded-full border border-[#3985FF]/35 bg-[#3985FF]/15 text-xs font-semibold text-[#65B7FF]">
            {initials || "OP"}
          </div>
          <div className="hidden sm:flex flex-col text-right">
            <span className="text-xs font-medium text-[#F4F7FC] leading-tight">
              {profile?.full_name ?? "Operations User"}
            </span>
            <span className="text-[11px] text-[#9AA9BD] leading-tight">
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
              <LogOut className="h-4 w-4 text-[#9AA9BD]" />
            </Button>
          )}
        </div>
      </div>
    </header>
  );
}
