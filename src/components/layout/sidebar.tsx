"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { motion } from "motion/react";
import {
  LayoutDashboard,
  ArrowLeftRight,
  Sparkles,
  GitBranch,
  ShieldCheck,
  FileText,
  Settings,
  Compass,
  X,
  PanelLeftClose,
  PanelLeftOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { RoleBadge } from "@/components/shared/status-badge";
import type { Profile } from "@/types/opspilot";

const NAV_ITEMS = [
  { href: "/overview", label: "Overview", icon: LayoutDashboard },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRight },
  { href: "/command-center", label: "AI Command Center", icon: Sparkles },
  { href: "/workflows", label: "Workflow History", icon: GitBranch },
  { href: "/approvals", label: "Approvals", icon: ShieldCheck, showBadge: true },
  { href: "/audit-logs", label: "Audit Logs", icon: FileText },
  { href: "/settings", label: "Settings", icon: Settings },
];

interface SidebarProps {
  profile?: Profile | null;
  pendingApprovalsCount?: number;
  collapsed?: boolean;
  onToggleCollapse?: () => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  profile,
  pendingApprovalsCount = 0,
  collapsed = false,
  onToggleCollapse,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();

  const renderAside = (isMobileDrawer: boolean) => {
    const isCollapsed = !isMobileDrawer && collapsed;

    return (
      <aside
        className={cn(
          "flex h-full flex-col border-r border-[#6592D6]/15 bg-[#080B12] transition-[width] duration-200 ease-out",
          isCollapsed ? "w-[74px]" : "w-64"
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-[#6592D6]/15 px-4">
          <Link
            href="/overview"
            className="flex items-center gap-2.5 overflow-hidden"
          >
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#3985FF]/40 bg-[#3985FF]/15 text-[#65B7FF]">
              <Compass className="h-4 w-4" />
            </div>
            {!isCollapsed && (
              <div className="min-w-0">
                <span className="text-sm font-semibold tracking-tight text-[#F4F7FC]">
                  OpsPilot
                </span>
                <p className="text-[11px] text-[#9AA9BD] truncate">
                  WebIntentOS
                </p>
              </div>
            )}
          </Link>

          {isMobileDrawer && onCloseMobile ? (
            <button
              type="button"
              onClick={onCloseMobile}
              className="rounded-lg p-1.5 text-[#9AA9BD] hover:bg-[#151F30] hover:text-[#F4F7FC] lg:hidden cursor-pointer"
              aria-label="Close navigation menu"
            >
              <X className="h-4 w-4" />
            </button>
          ) : (
            onToggleCollapse && (
              <button
                type="button"
                onClick={onToggleCollapse}
                className="hidden lg:inline-flex rounded-lg p-1.5 text-[#9AA9BD] hover:bg-[#151F30] hover:text-[#F4F7FC] cursor-pointer"
                aria-label={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
                title={isCollapsed ? "Expand sidebar" : "Collapse sidebar"}
              >
                {isCollapsed ? (
                  <PanelLeftOpen className="h-4 w-4" />
                ) : (
                  <PanelLeftClose className="h-4 w-4" />
                )}
              </button>
            )
          )}
        </div>

        <nav className="flex-1 space-y-1 p-2.5" aria-label="Primary navigation">
          {NAV_ITEMS.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(`${item.href}/`);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onCloseMobile}
                title={isCollapsed ? item.label : undefined}
                className={cn(
                  "relative flex items-center justify-between rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
                  isCollapsed && "justify-center px-2",
                  isActive
                    ? "text-[#F4F7FC]"
                    : "text-[#9AA9BD] hover:bg-[#101725] hover:text-[#F4F7FC]"
                )}
              >
                {isActive && (
                  <motion.span
                    layoutId={isMobileDrawer ? "nav-pill-mobile" : "nav-pill-desktop"}
                    transition={{ type: "spring", stiffness: 360, damping: 30 }}
                    className="absolute inset-0 rounded-xl border border-[#3985FF]/35 bg-[#3985FF]/14"
                  />
                )}
                <span className="relative z-10 flex items-center gap-3">
                  <Icon
                    className={cn(
                      "h-4 w-4 shrink-0",
                      isActive ? "text-[#65B7FF]" : "text-[#66768D]"
                    )}
                  />
                  {!isCollapsed && <span>{item.label}</span>}
                </span>

                {item.showBadge && pendingApprovalsCount > 0 && (
                  <span
                    className={cn(
                      "relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full border border-[#F2B84B]/40 bg-[#F2B84B]/20 px-1.5 text-[11px] font-semibold text-[#F2B84B]",
                      isCollapsed && "absolute right-1 top-1 h-4 min-w-4 px-1 text-[10px]"
                    )}
                  >
                    {pendingApprovalsCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-[#6592D6]/15 p-3">
          {isCollapsed ? (
            <div
              className="flex items-center justify-center rounded-xl border border-[#6592D6]/15 bg-[#101725] py-2"
              title={profile ? `${profile.full_name} (${profile.role})` : "Verified Engine"}
            >
              <span className="h-2 w-2 rounded-full bg-[#21C78A]" />
            </div>
          ) : (
            <div className="space-y-2.5 rounded-xl border border-[#6592D6]/15 bg-[#101725]/90 p-3">
              {profile && (
                <div className="flex items-center justify-between gap-2 border-b border-[#6592D6]/12 pb-2">
                  <div className="min-w-0">
                    <p className="truncate text-xs font-semibold text-[#F4F7FC]">
                      {profile.full_name}
                    </p>
                    <p className="truncate text-[11px] text-[#9AA9BD]">
                      {profile.email}
                    </p>
                  </div>
                  <RoleBadge role={profile.role} />
                </div>
              )}
              <div className="flex items-center justify-between text-[11px]">
                <span className="text-[#9AA9BD]">Execution Policy</span>
                <span className="inline-flex items-center gap-1 font-medium text-[#21C78A]">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#21C78A]" />
                  Verified
                </span>
              </div>
            </div>
          )}
        </div>
      </aside>
    );
  };

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{renderAside(false)}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-[#04060b]/80 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full">{renderAside(true)}</div>
        </div>
      )}
    </>
  );
}
