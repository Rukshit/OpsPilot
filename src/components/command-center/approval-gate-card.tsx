"use client";

import Link from "next/link";
import { ShieldAlert, CheckCircle2, XCircle, ArrowUpRight } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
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
  const preview = approval.preview_payload;
  const isSelfRequest = currentUser?.id === approval.requested_by;
  const isAdmin = currentUser?.role === "admin";
  const canDecide =
    approval.status === "pending" && isAdmin && !isSelfRequest && Boolean(onDecide);

  return (
    <Card className="border-amber-500/40 bg-amber-950/15">
      <CardHeader className="pb-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle className="flex items-center gap-2 text-amber-200">
            <ShieldAlert className="h-4 w-4 text-amber-400" />
            Sensitive Operation Approval Gate
          </CardTitle>
          <ApprovalStatusBadge status={approval.status} />
        </div>
      </CardHeader>
      <CardContent className="space-y-4 text-xs">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Proposed Operation</p>
            <p className="mt-1 font-mono font-semibold text-white">
              {preview.operation}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Affected Transactions</p>
            <p className="mt-1 text-lg font-semibold text-white">
              {preview.affected_count}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Total Exposure (INR)</p>
            <p className="mt-1 text-lg font-semibold text-amber-300">
              {formatINR(preview.total_amount)}
            </p>
          </div>
          <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3">
            <p className="text-slate-400">Requested By</p>
            <div className="mt-1 flex items-center gap-2">
              <span className="truncate font-medium text-slate-200">
                {preview.requester_email}
              </span>
              <RoleBadge role={preview.requester_role} />
            </div>
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-slate-300">
          <span className="font-semibold text-slate-200">Eligibility Policy: </span>
          {preview.eligibility_summary}
          {preview.eligible_transaction_refs?.length > 0 && (
            <p className="mt-1.5 font-mono text-[11px] text-slate-400">
              Sample refs: {preview.eligible_transaction_refs.slice(0, 8).join(", ")}
              {preview.eligible_transaction_refs.length > 8
                ? ` (+${preview.eligible_transaction_refs.length - 8} more)`
                : ""}
            </p>
          )}
        </div>

        {approval.status === "pending" && (
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {isSelfRequest ? (
              <p className="text-xs text-amber-300">
                Separation-of-duties policy: You requested this action, so a
                different Admin account must approve it on the{" "}
                <Link
                  href="/approvals"
                  className="underline hover:text-amber-200"
                >
                  Approvals
                </Link>{" "}
                page.
              </p>
            ) : !isAdmin ? (
              <p className="text-xs text-amber-300">
                Only an Admin user (different from the requester) can authorize
                this operation.
              </p>
            ) : (
              <p className="text-xs text-slate-300">
                Review the scope above and confirm to execute simulated retries.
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
                    onClick={() => onDecide?.("rejected")}
                  >
                    <XCircle className="h-3.5 w-3.5" />
                    Reject
                  </Button>
                  <Button
                    variant="success"
                    size="sm"
                    disabled={deciding}
                    onClick={() => onDecide?.("approved")}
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
    </Card>
  );
}
