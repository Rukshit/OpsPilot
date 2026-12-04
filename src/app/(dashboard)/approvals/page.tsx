"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  ShieldCheck,
  CheckCircle2,
  XCircle,
  RefreshCw,
  ArrowUpRight,
  Lock,
  IndianRupee,
  ListChecks,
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
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { useToast } from "@/components/ui/toast";
import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/status-badge";
import { formatINR } from "@/lib/utils";
import type { ApprovalRecord, Profile } from "@/types/opspilot";

export default function ApprovalsPage() {
  const { pushToast } = useToast();
  const [approvals, setApprovals] = useState<ApprovalRecord[]>([]);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [statusFilter, setStatusFilter] = useState("pending");
  const [reasons, setReasons] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(true);
  const [decidingId, setDecidingId] = useState<string | null>(null);
  const [rejectConfirmId, setRejectConfirmId] = useState<string | null>(null);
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
        const msg = json.error ?? "Failed to submit approval decision";
        setError(msg);
        pushToast({
          tone: "error",
          title: "Decision blocked",
          description: msg,
        });
        return;
      }

      const msg =
        decision === "approved"
          ? "Approval granted. Sensitive workflow executed and verified in PostgreSQL."
          : "Approval rejected and workflow cancelled.";
      setBanner(msg);
      pushToast({
        tone: decision === "approved" ? "success" : "info",
        title: decision === "approved" ? "Workflow approved" : "Workflow rejected",
        description:
          decision === "approved"
            ? "Execution finished and audited under separation of duties."
            : "Request cancelled and logged to the audit timeline.",
      });
      await refreshApprovals();
    } finally {
      setDecidingId(null);
      setRejectConfirmId(null);
    }
  }

  const queueExposure = useMemo(
    () =>
      approvals.reduce(
        (sum, app) => sum + (app.preview_payload?.total_amount ?? 0),
        0
      ),
    [approvals]
  );

  const rejectTarget = approvals.find((a) => a.id === rejectConfirmId) ?? null;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals Queue"
        description="Authorize or reject sensitive payment operations with server-enforced dual control and separation of duties."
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
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </>
        }
      />

      <RevealSection delay={0.03}>
        <div className="grid gap-3.5 sm:grid-cols-3">
          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#9AA9BD]">
                  Requests in View
                </p>
                <p className="mt-1 text-xl font-semibold text-[#F4F7FC] tabular-nums">
                  {approvals.length}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#3985FF]/25 bg-[#3985FF]/10 text-[#65B7FF]">
                <ListChecks className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#9AA9BD]">
                  Total INR Exposure
                </p>
                <p className="mt-1 text-xl font-semibold text-[#F2B84B] tabular-nums">
                  {formatINR(queueExposure)}
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#F2B84B]/25 bg-[#F2B84B]/10 text-[#F2B84B]">
                <IndianRupee className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="flex items-center justify-between p-4">
              <div>
                <p className="text-[11px] font-medium uppercase tracking-wider text-[#9AA9BD]">
                  Governance Mode
                </p>
                <p className="mt-1 text-sm font-medium text-[#21C78A]">
                  Self-Approval Blocked
                </p>
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#21C78A]/25 bg-[#21C78A]/10 text-[#21C78A]">
                <Lock className="h-4 w-4" />
              </div>
            </CardContent>
          </Card>
        </div>
      </RevealSection>

      {banner && (
        <div className="rounded-xl border border-[#21C78A]/35 bg-[#21C78A]/10 p-4 text-xs text-[#21C78A]">
          {banner}
        </div>
      )}

      {error && (
        <div className="rounded-xl border border-[#F16F75]/35 bg-[#F16F75]/10 p-4 text-xs text-[#F16F75]">
          {error}
        </div>
      )}

      <RevealSection delay={0.07}>
        {loading && approvals.length === 0 ? (
          <div className="py-12 text-center text-xs text-[#9AA9BD]">
            Loading approval requests...
          </div>
        ) : approvals.length === 0 ? (
          <Card>
            <CardContent className="flex flex-col items-center justify-center py-12 text-center">
              <div className="flex h-11 w-11 items-center justify-center rounded-2xl border border-slate-700/60 bg-[#080B12]">
                <ShieldCheck className="h-5 w-5 text-[#9AA9BD]" />
              </div>
              <p className="mt-3 text-sm font-medium text-[#F4F7FC]">
                No {statusFilter || ""} approval requests
              </p>
              <p className="mt-1 max-w-md text-xs text-[#9AA9BD]">
                Sensitive operations like &ldquo;Retry all eligible failed
                transactions&rdquo; will queue here for Admin review and
                authorization.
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
                <Card key={app.id} className="overflow-hidden">
                  <CardHeader className="flex flex-col gap-2 border-b border-slate-800/70 bg-[#151F30]/35 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <CardTitle className="font-mono text-sm text-[#F4F7FC]">
                          {preview?.operation ?? "sensitive_operation"}
                        </CardTitle>
                        <ApprovalStatusBadge status={app.status} />
                      </div>
                      <CardDescription className="mt-1 text-[#9AA9BD]">
                        Instruction:{" "}
                        <span className="text-[#F4F7FC]">
                          {app.workflow?.original_instruction ?? app.workflow_id}
                        </span>
                      </CardDescription>
                    </div>
                    <Link
                      href={`/workflows/${app.workflow_id}`}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700/60 bg-[#080B12]/70 px-2.5 py-1.5 text-xs font-medium text-[#65B7FF] transition-colors hover:border-[#3985FF]/50 hover:text-[#F4F7FC]"
                    >
                      Inspect Workflow <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  </CardHeader>
                  <CardContent className="space-y-4 pt-4 text-xs">
                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <div className="rounded-xl border border-slate-800/80 bg-[#080B12]/75 p-3">
                        <p className="text-[11px] text-[#9AA9BD]">
                          Affected Records
                        </p>
                        <p className="mt-1 text-lg font-semibold text-[#F4F7FC] tabular-nums">
                          {preview?.affected_count ?? 0}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800/80 bg-[#080B12]/75 p-3">
                        <p className="text-[11px] text-[#9AA9BD]">
                          Total INR Exposure
                        </p>
                        <p className="mt-1 text-lg font-semibold text-[#F2B84B] tabular-nums">
                          {formatINR(preview?.total_amount ?? 0)}
                        </p>
                      </div>
                      <div className="rounded-xl border border-slate-800/80 bg-[#080B12]/75 p-3">
                        <p className="text-[11px] text-[#9AA9BD]">Requester</p>
                        <div className="mt-1.5 flex items-center gap-2">
                          <span className="truncate text-[#F4F7FC]">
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
                      <div className="rounded-xl border border-slate-800/80 bg-[#080B12]/75 p-3">
                        <p className="text-[11px] text-[#9AA9BD]">
                          Requested At
                        </p>
                        <p className="mt-1.5 text-[#F4F7FC] tabular-nums">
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
                            <div className="flex flex-wrap items-center gap-2">
                              <Button
                                variant="destructive"
                                size="sm"
                                disabled={decidingId === app.id}
                                onClick={() => setRejectConfirmId(app.id)}
                              >
                                <XCircle className="h-3.5 w-3.5" />
                                Reject
                              </Button>
                              <Button
                                variant="success"
                                size="sm"
                                disabled={decidingId === app.id}
                                onClick={() =>
                                  handleDecision(app.id, "approved")
                                }
                              >
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {decidingId === app.id
                                  ? "Executing..."
                                  : "Approve & Execute"}
                              </Button>
                            </div>
                          </>
                        ) : (
                          <div className="flex items-center gap-2 rounded-lg border border-[#F2B84B]/30 bg-[#F2B84B]/10 px-3 py-2 text-[#F2B84B]">
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                            <span>
                              {isSelf
                                ? "Blocked by separation of duties: Sign in as a different Admin user to approve your own request."
                                : "Admin authorization required to approve or reject this request."}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {app.status !== "pending" &&
                      (app.decision_reason || app.approver) && (
                        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-3 text-[11px] text-[#9AA9BD]">
                          <span>
                            Reviewed by{" "}
                            <span className="text-[#F4F7FC]">
                              {app.approver?.email ?? app.approved_by ?? "Admin"}
                            </span>
                            {app.decided_at
                              ? ` on ${new Date(app.decided_at).toLocaleString(
                                  "en-IN"
                                )}`
                              : ""}
                          </span>
                          {app.decision_reason && (
                            <span className="italic text-[#9AA9BD]">
                              Note: &ldquo;{app.decision_reason}&rdquo;
                            </span>
                          )}
                        </div>
                      )}
                  </CardContent>
                </Card>
              );
            })}
          </div>
        )}
      </RevealSection>

      <ConfirmDialog
        open={Boolean(rejectTarget)}
        title="Reject Sensitive Operation"
        description={
          rejectTarget
            ? `Rejecting "${rejectTarget.preview_payload?.operation ?? "operation"}" cancels execution for ${rejectTarget.preview_payload?.affected_count ?? 0} records (${formatINR(rejectTarget.preview_payload?.total_amount ?? 0)}) and logs the rejection to the immutable audit trail.`
            : ""
        }
        confirmLabel="Confirm Rejection"
        confirmVariant="destructive"
        loading={Boolean(rejectTarget && decidingId === rejectTarget.id)}
        onCancel={() => setRejectConfirmId(null)}
        onConfirm={() => {
          if (rejectTarget) {
            void handleDecision(rejectTarget.id, "rejected");
          }
        }}
      />
    </div>
  );
}
