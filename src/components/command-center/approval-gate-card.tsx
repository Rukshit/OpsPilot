"use client";

import { useState } from "react";
import Link from "next/link";
import { ShieldAlert, CheckCircle2, XCircle, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { ApprovalStatusBadge, RoleBadge } from "@/components/shared/status-badge";
import { formatINR } from "@/lib/utils";
import type { ApprovalRecord, Profile } from "@/types/opspilot";

interface ApprovalGateCardProps {
  approval: ApprovalRecord;
  currentUser: Profile | null;
  onDecide?: (decision: "approved" | "rejected") => void;
  deciding?: boolean;
}

export function ApprovalGateCard({
  approval,
  currentUser,
  onDecide,
  deciding = false,
}: ApprovalGateCardProps) {
  const [confirmAction, setConfirmAction] = useState<
    "approved" | "rejected" | null
  >(null);
  const preview = approval.preview_payload;
  const isSelfRequest = currentUser?.id === approval.requested_by;
  const isAdmin = currentUser?.role === "admin";
  const canDecide =
    approval.status === "pending" && isAdmin && !isSelfRequest && Boolean(onDecide);

  return (
    <Card className="border-[#F2B84B]/40 bg-gradient-to-b from-[#1a1814]/80 to-[#101725]/95">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-[#F2B84B]">
            <ShieldAlert className="h-4 w-4" />
            Sensitive Operation Approval Gate
          </CardTitle>
          <ApprovalStatusBadge status={approval.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-[#6592D6]/15 bg-[#080B12]/70 p-3.5">
            <p className="text-[#9AA9BD]">Proposed Operation</p>
            <p className="mt-1 font-mono font-semibold text-[#F4F7FC]">
              {preview.operation}
            </p>
          </div>
          <div className="rounded-xl border border-[#6592D6]/15 bg-[#080B12]/70 p-3.5">
            <p className="text-[#9AA9BD]">Affected Transactions</p>
            <p className="mt-1 text-lg font-semibold text-[#F4F7FC] tabular-nums">
              {preview.affected_count}
            </p>
          </div>
          <div className="rounded-xl border border-[#6592D6]/15 bg-[#080B12]/70 p-3.5">
            <p className="text-[#9AA9BD]">Total Exposure (INR)</p>
            <p className="mt-1 text-lg font-semibold text-[#F2B84B] tabular-nums">
              {formatINR(preview.total_amount)}
            </p>
          </div>
          <div className="rounded-xl border border-[#6592D6]/15 bg-[#080B12]/70 p-3.5">
            <p className="text-[#9AA9BD]">Requested By</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="truncate font-medium text-[#F4F7FC]">
                {preview.requester_email}
              </span>
              <RoleBadge role={preview.requester_role} />
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-[#6592D6]/15 bg-[#080B12]/70 p-3.5 text-[#9AA9BD]">
          <span className="font-semibold text-[#F4F7FC]">
            Eligibility Policy:{" "}
          </span>
          {preview.eligibility_summary}
          {preview.eligible_transaction_refs?.length > 0 && (
            <p className="mt-1.5 font-mono text-[11px] text-[#65B7FF]">
              Sample refs:{" "}
              {preview.eligible_transaction_refs.slice(0, 8).join(", ")}
              {preview.eligible_transaction_refs.length > 8
                ? ` (+${preview.eligible_transaction_refs.length - 8} more)`
                : ""}
            </p>
          )}
        </div>

        {approval.status === "pending" && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {isSelfRequest ? (
              <p className="text-xs text-[#F2B84B]">
                Separation-of-duties policy: You requested this action, so a
                different Admin account must approve it on the{" "}
                <Link
                  href="/approvals"
                  className="underline hover:text-[#F4F7FC]"
                >
                  Approvals
                </Link>{" "}
                page.
              </p>
            ) : !isAdmin ? (
              <p className="text-xs text-[#F2B84B]">
                Only an Admin user (different from the requester) can authorize
                this operation.
              </p>
            ) : (
              <p className="text-xs text-[#9AA9BD]">
                Review exposure and confirm before executing simulated retries.
              </p>
            )}

            <div className="flex items-center gap-2">
              <Link href="/approvals">
                <Button variant="outline" size="sm">
                  Approval Queue <ArrowUpRight className="h-3.5 w-3.5" />
                </Button>
              </Link>
              {canDecide && (
                <>
                  <Button
                    variant="destructive"
                    size="sm"
                    disabled={deciding}
                    onClick={() => setConfirmAction("rejected")}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    variant="success"
                    size="sm"
                    disabled={deciding}
                    onClick={() => setConfirmAction("approved")}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Approve & Execute
                  </Button>
                </>
              )}
            </div>
          </div>
        )}
      </CardContent>

      <ConfirmDialog
        open={confirmAction !== null}
        title={
          confirmAction === "approved"
            ? "Confirm Sensitive Retry Execution"
            : "Confirm Approval Rejection"
        }
        description={
          confirmAction === "approved"
            ? `Authorize simulated retry for ${preview.affected_count} eligible failed transactions totaling ${formatINR(preview.total_amount)}?`
            : "Rejecting will permanently cancel this pending workflow and log the decision in the audit trail."
        }
        confirmLabel={
          confirmAction === "approved"
            ? "Confirm & Execute"
            : "Confirm Rejection"
        }
        confirmVariant={confirmAction === "approved" ? "success" : "destructive"}
        loading={deciding}
        onCancel={() => setConfirmAction(null)}
        onConfirm={() => {
          const act = confirmAction;
          setConfirmAction(null);
          if (act) onDecide?.(act);
        }}
      />
    </Card>
  );
}
