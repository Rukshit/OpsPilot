"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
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
} from "lucide-react";
import { cn } from "@/lib/utils";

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
  pendingApprovalsCount?: number;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

export function Sidebar({
  pendingApprovalsCount = 0,
  mobileOpen = false,
  onCloseMobile,
}: SidebarProps) {
  const pathname = usePathname();

  const content = (
    <aside className="flex h-full w-64 flex-col border-r border-slate-800/90 bg-[#070c18]">
      <div className="flex h-16 items-center justify-between border-b border-slate-800/80 px-5">
        <Link href="/overview" className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-blue-600/20 border border-blue-500/40 text-blue-400">
            <Compass className="h-4 w-4" />
          </div>
          <div>
            <span className="text-sm font-semibold tracking-tight text-white">
              OpsPilot
            </span>
            <p className="text-[10px] font-medium uppercase tracking-wider text-slate-400">
              WebIntentOS
            </p>
          </div>
        </Link>
        {onCloseMobile && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="rounded-md p-1 text-slate-400 hover:bg-slate-800 hover:text-white lg:hidden"
            aria-label="Close navigation menu"
          >
            <X className="h-4 w-4" />
          </button>
        )}
      </div>

      <nav className="flex-1 space-y-1 p-3" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => {
          const isActive =
            pathname === item.href || pathname.startsWith(`${item.href}/`);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              onClick={onCloseMobile}
              className={cn(
                "flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors",
                isActive
                  ? "bg-blue-600/15 text-blue-300 border border-blue-500/30"
                  : "text-slate-400 hover:bg-slate-800/60 hover:text-slate-100 border border-transparent"
              )}
            >
              <span className="flex items-center gap-3">
                <Icon
                  className={cn(
                    "h-4 w-4",
                    isActive ? "text-blue-400" : "text-slate-500"
                  )}
                />
                {item.label}
              </span>
              {item.showBadge && pendingApprovalsCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-amber-500/20 px-1.5 text-[11px] font-semibold text-amber-300 border border-amber-500/30">
                  {pendingApprovalsCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      <div className="border-t border-slate-800/80 p-4">
        <div className="rounded-lg border border-slate-800 bg-slate-900/60 p-3">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-medium text-slate-300">
              Execution Mode
            </span>
            <span className="inline-flex items-center gap-1 text-[10px] font-medium text-emerald-400">
              <span className="h-1.5 w-1.5 rounded-full bg-emerald-400" />
              Verified
            </span>
          </div>
          <p className="mt-1 text-[11px] text-slate-500">
            Allowlisted actions · RBAC · Audit enabled
          </p>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      <div className="hidden lg:block lg:shrink-0">{content}</div>
      {mobileOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70 backdrop-blur-xs"
            onClick={onCloseMobile}
          />
          <div className="relative z-10 flex h-full">{content}</div>
        </div>
      )}
    </>
  );
}
