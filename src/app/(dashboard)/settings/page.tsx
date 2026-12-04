"use client";

import { useEffect, useState } from "react";
import {
  ShieldCheck,
  CheckCircle2,
  AlertTriangle,
  Database,
  Cpu,
  UserCheck,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RevealSection } from "@/components/motion/primitives";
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
import { useToast } from "@/components/ui/toast";
import { RoleBadge } from "@/components/shared/status-badge";
import { ROLE_CAPABILITIES } from "@/lib/rbac/permissions";
import type { Profile, UserRole } from "@/types/opspilot";

export default function SettingsPage() {
  const { pushToast } = useToast();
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
        const errMsg = json.error ?? "Failed to update role";
        setMessage(errMsg);
        pushToast({
          tone: "error",
          title: "Role update blocked",
          description: errMsg,
        });
        return;
      }
      setProfiles((prev) =>
        prev.map((p) => (p.id === userId ? { ...p, role } : p))
      );
      const okMsg = `Updated ${json.data.email} role to ${role}.`;
      setMessage(okMsg);
      pushToast({
        tone: "success",
        title: "Role updated",
        description: okMsg,
      });
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settings & Access Control"
        description="Inspect server-side RBAC boundaries, live Supabase and Gemini health diagnostics, and manage workspace roles."
      />

      {health && (
        <RevealSection delay={0.03}>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-[#9AA9BD]">
                  Database Connectivity
                </CardTitle>
                <Database className="h-4 w-4 text-[#65B7FF]" />
              </CardHeader>
              <CardContent className="flex items-center gap-2 text-sm font-medium">
                {health.dbConnected ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#21C78A]" />
                    <span className="text-[#21C78A] tabular-nums">
                      Connected ({health.transactionCount ?? 0} transactions)
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#F2B84B]" />
                    <span className="text-[#F2B84B]">Not connected</span>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-[#9AA9BD]">
                  AI Planner Engine
                </CardTitle>
                <Cpu className="h-4 w-4 text-[#65B7FF]" />
              </CardHeader>
              <CardContent className="flex items-center gap-2 text-sm font-medium">
                {health.aiConfigured ? (
                  <>
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-[#21C78A]" />
                    <span className="text-[#21C78A]">
                      Google Gemini API Active
                    </span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-4 w-4 shrink-0 text-[#F2B84B]" />
                    <span className="text-[#F2B84B]">
                      Deterministic Fallback Mode (GEMINI_API_KEY unset)
                    </span>
                  </>
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <CardTitle className="text-xs font-medium text-[#9AA9BD]">
                  Active Session Identity
                </CardTitle>
                <UserCheck className="h-4 w-4 text-[#65B7FF]" />
              </CardHeader>
              <CardContent className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate font-medium text-[#F4F7FC]">
                  {me ? `${me.full_name} (${me.email})` : "Not authenticated"}
                </span>
                {me && <RoleBadge role={me.role} />}
              </CardContent>
            </Card>
          </div>
        </RevealSection>
      )}

      <RevealSection delay={0.07}>
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-[#F4F7FC]">
              <ShieldCheck className="h-4 w-4 text-[#3985FF]" />
              Role-Based Access Control Matrix
            </CardTitle>
            <CardDescription className="text-[#9AA9BD]">
              Permissions are enforced server-side on every API route, RLS
              policy, and workflow execution step.
            </CardDescription>
          </CardHeader>
          <CardContent className="grid gap-4 md:grid-cols-3">
            {(["admin", "analyst", "operator"] as UserRole[]).map((roleKey) => {
              const cap = ROLE_CAPABILITIES[roleKey];
              const isCurrentRole = me?.role === roleKey;
              return (
                <div
                  key={roleKey}
                  className={`space-y-3 rounded-xl border p-4 transition-colors ${
                    isCurrentRole
                      ? "border-[#3985FF]/45 bg-[#151F30]/60 shadow-[0_0_24px_-14px_rgba(57,133,255,0.5)]"
                      : "border-slate-800/80 bg-[#080B12]/75"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-semibold text-[#F4F7FC]">
                      {cap.label}
                    </span>
                    <RoleBadge role={roleKey} />
                  </div>
                  <p className="text-xs leading-relaxed text-[#9AA9BD]">
                    {cap.description}
                  </p>
                  <div className="pt-1">
                    <p className="text-[11px] font-medium uppercase tracking-wider text-[#9AA9BD]/80">
                      Allowlisted Actions
                    </p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {cap.allowedActions.map((act) => (
                        <span
                          key={act}
                          className="rounded-md border border-slate-700/60 bg-[#101725] px-2 py-0.5 font-mono text-[10px] text-[#F4F7FC]"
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
      </RevealSection>

      {me?.role === "admin" && (
        <RevealSection delay={0.11}>
          <Card>
            <CardHeader>
              <CardTitle className="text-[#F4F7FC]">
                User Role Management (Admin Only)
              </CardTitle>
              <CardDescription className="text-[#9AA9BD]">
                Updates persist to Supabase profiles and append a signed audit
                log entry.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-3">
              {message && (
                <div className="rounded-xl border border-[#3985FF]/35 bg-[#3985FF]/10 px-3.5 py-2.5 text-xs text-[#65B7FF]">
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
                      <TableCell className="font-medium text-[#F4F7FC]">
                        {p.full_name}
                      </TableCell>
                      <TableCell className="font-mono text-xs text-[#9AA9BD]">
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
        </RevealSection>
      )}
    </div>
  );
}
