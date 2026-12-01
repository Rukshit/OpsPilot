"use client";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/layout/app-shell";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Profile } from "@/types/opspilot";

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [pendingApprovalsCount, setPendingApprovalsCount] = useState(0);
  const [supabaseConfigured, setSupabaseConfigured] = useState(true);
  const [checked, setChecked] = useState(false);

  const loadSession = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      setSupabaseConfigured(Boolean(data.supabaseConfigured));
      setProfile(data.profile ?? null);
      setPendingApprovalsCount(data.pendingApprovalsCount ?? 0);

      if (data.supabaseConfigured && !data.profile) {
        router.replace("/login");
      }
    } finally {
      setChecked(true);
    }
  }, [router]);

  useEffect(() => {
    loadSession();
  }, [loadSession]);

  async function handleSignOut() {
    const supabase = createSupabaseBrowserClient();
    if (supabase) {
      await supabase.auth.signOut();
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <AppShell
      profile={profile}
      pendingApprovalsCount={pendingApprovalsCount}
      dbConnected={supabaseConfigured && Boolean(profile)}
      onSignOut={profile ? handleSignOut : undefined}
    >
      {checked && !supabaseConfigured && (
        <div className="mb-5 rounded-xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs text-amber-200">
          <p className="font-semibold text-amber-100">
            Database Setup Required (`.env.local`)
          </p>
          <p className="mt-1 text-amber-200/80">
            Configure <code>NEXT_PUBLIC_SUPABASE_URL</code>,{" "}
            <code>NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY</code> (or{" "}
            <code>NEXT_PUBLIC_SUPABASE_ANON_KEY</code>), and{" "}
            <code>SUPABASE_SECRET_KEY</code> (or{" "}
            <code>SUPABASE_SERVICE_ROLE_KEY</code>) in <code>.env.local</code>,
            apply <code>supabase/migrations/0001_initial_schema.sql</code>, and
            run <code>npm run db:seed</code> to load live transactions and enable
            authentication.
          </p>
        </div>
      )}
      {children}
    </AppShell>
  );
}
