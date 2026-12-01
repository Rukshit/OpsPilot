"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ArrowUpRight,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/status-badge";
import { formatINR } from "@/lib/utils";
import type { ApprovalRecord, Profile } from "@/types/opspilot";

export default function ApprovalsPage() {
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [banner, setBanner] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const qs = statusFilter ? `?status=${statusFilter}` : "";
    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()),
      fetch(`/api/approvals${qs}`, { cache: "no-store" }).then(async (r) => ({
        ok: r.ok,
        json: await r.json(),
      })),
    ])
      .then(([meJson, appRes]) => {
        if (!active) return;
        setCurrentUser(meJson.profile ?? null);
        if (!appRes.ok) {
          setError(appRes.json.error ?? "Failed to load approvals");
          return;
        }
        setError(null);
        setApprovals(appRes.json.data ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load approvals"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [statusFilter]);

  async function refreshApprovals() {
    setLoading(true);
    setError(null);
    const qs = statusFilter ? `?status=${statusFilter}` : "";
    try {
      const res = await fetch(`/api/approvals${qs}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to load approvals");
        return;
      }
      setApprovals(json.data ?? []);
    } finally {
      setLoading(false);
    }
  }

  async function handleDecision(
    approvalId: string,
    decision: "approved" | "rejected"
  ) {
    setDecidingId(approvalId);
    setError(null);
    setBanner(null);

    try {
      const res = await fetch(`/api/approvals/${approvalId}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          reason: reasons[approvalId] || undefined,
          idempotencyKey: `queue-decision-${approvalId}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to submit approval decision");
        return;
      }

      setBanner(
        decision === "approved"
          ? "Approval granted. Sensitive workflow executed and verified in PostgreSQL."
          : "Approval rejected and workflow cancelled."
      );
      await refreshApprovals();
    } finally {
      setDecidingId(null);
    }
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Approvals Queue"
        description="Authorize or reject sensitive payment operations with server-enforced separation of duties."
        actions={
          <>
            <Select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="w-36"
              aria-label="Filter approval status"
            >
              <option value="pending">Pending</option>
              <option value="approved">Approved</option>
              <option value="rejected">Rejected</option>
              <option value="">All</option>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={refreshApprovals}
              disabled={loading}
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
              Refresh
            </Button>
          </>
        }
      />

      {banner && (
        <div className="rounded-xl border border-emerald-500/40 bg-emerald-950/20 p-4 text-xs text-emerald-200">
          {banner}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-red-500/40 bg-red-950/30 p-4 text-xs text-red-200">
          {error}
        </div>
      )}

      {loading && approvals.length === 0 ? (
        <div className="py-12 text-center text-xs text-slate-400">
          Loading approval requests...
        </div>
      ) : approvals.length === 0 ? (
        <Card className="border-slate-800/80">
          <CardContent className="flex flex-col items-center justify-center py-12 text-center">
            <ShieldCheck className="h-8 w-8 text-slate-500" />
            <p className="mt-3 text-sm font-medium text-slate-200">
              No {statusFilter || ""} approval requests
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Sensitive operations like &ldquo;Retry all eligible failed
              transactions&rdquo; will appear here for authorization.
            </p>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-4">
          {approvals.map((app) => {
            const preview = app.preview_payload;
            const isSelf = currentUser?.id === app.requested_by;
            const isAdmin = currentUser?.role === "admin";
            const canDecide = app.status === "pending" && isAdmin && !isSelf;

            return (
              <Card key={app.id} className="border-slate-800/90">
                <CardHeader className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <CardTitle className="font-mono text-sm text-white">
                        {preview?.operation ?? "sensitive_operation"}
                      </CardTitle>
                      <ApprovalStatusBadge status={app.status} />
                    </div>
                    <CardDescription className="mt-1">
                      Instruction:{" "}
                      {app.workflow?.original_instruction ?? app.workflow_id}
                    </CardDescription>
                  </div>
                  <Link
                    href={`/workflows/${app.workflow_id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-400 hover:text-blue-300"
                  >
                    Inspect Workflow <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </CardHeader>
                <CardContent className="space-y-4 text-xs">
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                      <p className="text-slate-400">Affected Records</p>
                      <p className="mt-1 text-lg font-semibold text-white">
                        {preview?.affected_count ?? 0}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                      <p className="text-slate-400">Total INR Exposure</p>
                      <p className="mt-1 text-lg font-semibold text-amber-300">
                        {formatINR(preview?.total_amount ?? 0)}
                      </p>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                      <p className="text-slate-400">Requester</p>
                      <div className="mt-1 flex items-center gap-2">
                        <span className="truncate text-slate-200">
                          {app.requester?.email ?? preview?.requester_email}
                        </span>
                        {(app.requester?.role ?? preview?.requester_role) && (
                          <RoleBadge
                            role={
                              (app.requester?.role ??
                                preview?.requester_role)!
                            }
                          />
                        )}
                      </div>
                    </div>
                    <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
                      <p className="text-slate-400">Requested At</p>
                      <p className="mt-1 text-slate-200">
                        {new Date(app.created_at).toLocaleString("en-IN")}
                      </p>
                    </div>
                  </div>

                  {app.status === "pending" && (
                    <div className="flex flex-col gap-3 border-t border-slate-800/80 pt-3 sm:flex-row sm:items-center sm:justify-between">
                      {canDecide ? (
                        <>
                          <Input
                            value={reasons[app.id] ?? ""}
                            onChange={(e) =>
                              setReasons((prev) => ({
                                ...prev,
                                [app.id]: e.target.value,
                              }))
                            }
                            placeholder="Optional decision note for audit trail..."
                            className="sm:max-w-sm"
                          />
                          <div className="flex items-center gap-2">
                            <Button
                              variant="destructive"
                              size="sm"
                              disabled={decidingId === app.id}
                              onClick={() => handleDecision(app.id, "rejected")}
                            >
                              <XCircle className="h-3.5 w-3.5" />
                              Reject
                            </Button>
                            <Button
                              variant="success"
                              size="sm"
                              disabled={decidingId === app.id}
                              onClick={() => handleDecision(app.id, "approved")}
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              {decidingId === app.id
                                ? "Executing..."
                                : "Approve & Execute"}
                            </Button>
                          </div>
                        </>
                      ) : (
                        <p className="text-amber-300">
                          {isSelf
                            ? "Blocked by separation of duties: Sign in as a different Admin user to approve your own request."
                            : "Admin authorization required to approve or reject this request."}
                        </p>
                      )}
                    </div>
                  )}
                </CardContent>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
