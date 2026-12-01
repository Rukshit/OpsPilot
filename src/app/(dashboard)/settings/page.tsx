"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, CheckCircle2, AlertTriangle } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { RoleBadge } from "@/components/shared/status-badge";
import { ROLE_CAPABILITIES } from "@/lib/rbac/permissions";
import type { Profile, UserRole } from "@/types/opspilot";

export default function SettingsPage() {
  const [me, setMe] = useState<Profile | null>(null);
  const [profiles, setProfiles] = useState<Profile[]>([]);
  const [health, setHealth] = useState<{
    supabaseConfigured: boolean;
    dbConnected: boolean;
    aiConfigured: boolean;
    aiMode: string;
    transactionCount: number | null;
  } | null>(null);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/health", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(async ([meJson, healthJson]) => {
        if (!active) return;
        setMe(meJson.profile ?? null);
        setHealth(healthJson);

        if (meJson.profile?.role === "admin") {
          const usersRes = await fetch("/api/users", { cache: "no-store" });
          if (usersRes.ok && active) {
            const usersJson = await usersRes.json();
            setProfiles(usersJson.data ?? []);
          }
        }
      })
      .catch(() => {
        // Handled by UI fallback state
      });

    return () => {
      active = false;
    };
  }, []);

  async function handleRoleChange(userId: string, role: UserRole) {
    setSavingId(userId);
    setMessage(null);
    try {
      const res = await fetch("/api/users", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId, role }),
      });
      const json = await res.json();
      if (!res.ok) {
        setMessage(json.error ?? "Failed to update role");
        return;
      }
      setProfiles((prev) =>
        prev.map((p) => (p.id === userId ? { ...p, role } : p))
      );
      setMessage(`Updated ${json.data.email} role to ${role}.`);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Access Control"
        description="Inspect RBAC enforcement rules, system health diagnostics, and manage user permissions."
      />

      {health && (
        <div className="grid gap-4 md:grid-cols-3">
          <Card className="border-slate-800/80">
            <CardHeader>
              <CardTitle className="text-xs text-slate-400">
                Database Connectivity
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-2 text-sm font-medium">
              {health.dbConnected ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-300">
                    Connected ({health.transactionCount ?? 0} transactions)
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <span className="text-amber-300">Not connected</span>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-800/80">
            <CardHeader>
              <CardTitle className="text-xs text-slate-400">
                AI Planner Engine
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center gap-2 text-sm font-medium">
              {health.aiConfigured ? (
                <>
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  <span className="text-emerald-300">
                    Google Gemini API Active
                  </span>
                </>
              ) : (
                <>
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                  <span className="text-amber-300">
                    Deterministic Fallback Mode (GEMINI_API_KEY unset)
                  </span>
                </>
              )}
            </CardContent>
          </Card>

          <Card className="border-slate-800/80">
            <CardHeader>
              <CardTitle className="text-xs text-slate-400">
                Active Session Identity
              </CardTitle>
            </CardHeader>
            <CardContent className="flex items-center justify-between text-xs">
              <span className="text-slate-200">
                {me ? `${me.full_name} (${me.email})` : "Not authenticated"}
              </span>
              {me && <RoleBadge role={me.role} />}
            </CardContent>
          </Card>
        </div>
      )}

      <Card className="border-slate-800/80">
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-blue-400" />
            Role-Based Access Control Matrix
          </CardTitle>
          <CardDescription>
            Permissions are enforced server-side on every API route and workflow action.
          </CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 md:grid-cols-3">
          {(["admin", "analyst", "operator"] as UserRole[]).map((roleKey) => {
            const cap = ROLE_CAPABILITIES[roleKey];
            return (
              <div
                key={roleKey}
                className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 space-y-2.5"
              >
                <div className="flex items-center justify-between">
                  <span className="text-sm font-semibold text-white">
                    {cap.label}
                  </span>
                  <RoleBadge role={roleKey} />
                </div>
                <p className="text-xs text-slate-400">{cap.description}</p>
                <div className="pt-1">
                  <p className="text-[11px] font-medium uppercase tracking-wider text-slate-500">
                    Allowlisted Actions
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1">
                    {cap.allowedActions.map((act) => (
                      <span
                        key={act}
                        className="rounded bg-slate-900 border border-slate-800 px-1.5 py-0.5 font-mono text-[10px] text-slate-300"
                      >
                        {act}
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}
        </CardContent>
      </Card>

      {me?.role === "admin" && (
        <Card className="border-slate-800/80">
          <CardHeader>
            <CardTitle>User Role Management (Admin Only)</CardTitle>
            <CardDescription>
              Updates persist to Supabase profiles and write an audit log entry.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3">
            {message && (
              <div className="rounded-lg border border-blue-500/30 bg-blue-500/10 px-3 py-2 text-xs text-blue-200">
                {message}
              </div>
            )}
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Name</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Current Role</TableHead>
                  <TableHead>Change Role</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {profiles.map((p) => (
                  <TableRow key={p.id}>
                    <TableCell className="font-medium text-white">
                      {p.full_name}
                    </TableCell>
                    <TableCell className="font-mono text-xs text-slate-300">
                      {p.email}
                    </TableCell>
                    <TableCell>
                      <RoleBadge role={p.role} />
                    </TableCell>
                    <TableCell>
                      <Select
                        value={p.role}
                        disabled={savingId === p.id}
                        onChange={(e) =>
                          handleRoleChange(p.id, e.target.value as UserRole)
                        }
                        className="w-36"
                      >
                        <option value="admin">admin</option>
                        <option value="analyst">analyst</option>
                        <option value="operator">operator</option>
                      </Select>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
