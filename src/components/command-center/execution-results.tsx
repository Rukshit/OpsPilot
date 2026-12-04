"use client";

import {
  CheckCircle2,
  AlertTriangle,
  Download,
  RotateCcw,
  ShieldCheck,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { FailureChart } from "@/components/dashboard/failure-chart";
import { TransactionStatusBadge } from "@/components/shared/status-badge";
import { formatINR } from "@/lib/utils";
import type { Transaction, WorkflowRecord } from "@/types/opspilot";

interface ExecutionResultsProps {
  workflow: WorkflowRecord;
  onSafeRetry?: () => void;
  retrying?: boolean;
}

export function ExecutionResults({
  workflow,
  onSafeRetry,
  retrying = false,
}: ExecutionResultsProps) {
  const summary = (workflow.result_summary ?? {}) as Record<string, unknown>;
  const verification = summary.verification as
    | {
        verified: boolean;
        checkType: string;
        details: string;
        checkedAt: string;
      }
    | undefined;

  const failureAnalysis = summary.failureAnalysis as
    | {
        totalFailed: number;
        mostCommonReason: string | null;
        distribution: Array<{
          reason: string;
          count: number;
          percentage: number;
          amount: number;
        }>;
      }
    | undefined;

  const failureRate = summary.failureRate as
    | {
        totalCount: number;
        failedCount: number;
        successCount: number;
        failurePercentage: number;
        successPercentage: number;
      }
    | undefined;

  const report = summary.report as
    | {
        title: string;
        summaryText: string;
        totalCount: number;
        totalAmount: number;
      }
    | undefined;

  const retrySummary = summary.retrySummary as
    | {
        attemptedCount: number;
        recoveredCount: number;
        stillFailedCount: number;
        updates: Array<{
          transaction_reference: string;
          previousStatus: string;
          expectedStatus: string;
          expectedRetryCount: number;
          amount: number;
        }>;
      }
    | undefined;

  const failedStep = summary.failedStep as
    | {
        action_name: string;
        error_message: string;
        safeToRetry: boolean;
      }
    | undefined;

  const transactions =
    (summary.transactions as Transaction[] | undefined) ?? [];
  const hasCsvExport = Boolean(summary.hasCsvExport);

  if (workflow.status === "failed" && failedStep) {
    return (
      <Card className="border-[#F16F75]/45 bg-[#1b1116]/90">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-[#F16F75]">
            <AlertTriangle className="h-4 w-4" />
            Workflow Execution Halted at Step: {failedStep.action_name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <p className="text-[#F4F7FC]">{failedStep.error_message}</p>
          <p className="text-[#9AA9BD]">
            Completed steps before failure:{" "}
            {((summary.completedSteps as string[]) ?? []).join(" → ") || "None"}
          </p>
          {failedStep.safeToRetry && onSafeRetry ? (
            <Button
              variant="outline"
              size="sm"
              onClick={onSafeRetry}
              disabled={retrying}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              {retrying ? "Retrying Safely..." : "Retry Failed Read/Compute Step"}
            </Button>
          ) : (
            <p className="text-[#F2B84B]">
              This action is not eligible for blind automatic retry to avoid
              duplicate state mutations.
            </p>
          )}
        </CardContent>
      </Card>
    );
  }

  if (workflow.status !== "completed") {
    return null;
  }

  return (
    <div className="space-y-5">
      {verification && (
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl border p-4 text-xs ${
            verification.verified
              ? "border-[#21C78A]/35 bg-[#21C78A]/10 text-[#F4F7FC]"
              : "border-[#F16F75]/40 bg-[#F16F75]/10 text-[#F16F75]"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck
              className={`mt-0.5 h-4 w-4 shrink-0 ${
                verification.verified ? "text-[#21C78A]" : "text-[#F16F75]"
              }`}
            />
            <div>
              <p className="font-semibold">
                Independent Backend Verification:{" "}
                <span
                  className={
                    verification.verified ? "text-[#21C78A]" : "text-[#F16F75]"
                  }
                >
                  {verification.verified ? "PASSED" : "FAILED"}
                </span>
              </p>
              <p className="mt-0.5 text-[#9AA9BD]">{verification.details}</p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-[#9AA9BD] tabular-nums">
            {new Date(verification.checkedAt).toLocaleTimeString("en-IN")}
          </span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs text-[#9AA9BD]">
              Matched Records
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-[#F4F7FC] tabular-nums">
            {Number(summary.matchedCount ?? transactions.length)}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="pb-1">
            <CardTitle className="text-xs text-[#9AA9BD]">
              Total INR Volume
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-[#F4F7FC] tabular-nums">
            {formatINR(Number(summary.totalAmount ?? 0))}
          </CardContent>
        </Card>

        {failureRate && (
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-[#9AA9BD]">
                Failure Percentage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-[#F16F75] tabular-nums">
                {failureRate.failurePercentage}%
              </div>
              <p className="text-[11px] text-[#9AA9BD]">
                {failureRate.failedCount} failed of {failureRate.totalCount} total
              </p>
            </CardContent>
          </Card>
        )}

        {failureAnalysis && (
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-[#9AA9BD]">
                Top Failure Reason
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-base font-semibold text-[#F2B84B]">
                {failureAnalysis.mostCommonReason ?? "None"}
              </div>
              <p className="text-[11px] text-[#9AA9BD]">
                {failureAnalysis.distribution[0]?.count ?? 0} occurrences
              </p>
            </CardContent>
          </Card>
        )}

        {retrySummary && (
          <Card>
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-[#9AA9BD]">
                Simulated Retry Outcome
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-[#21C78A] tabular-nums">
                {retrySummary.recoveredCount} / {retrySummary.attemptedCount}{" "}
                Recovered
              </div>
              <p className="text-[11px] text-[#9AA9BD]">
                {retrySummary.stillFailedCount} remained failed
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {report && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-[#65B7FF]" />
                {report.title}
              </CardTitle>
            </div>
            {hasCsvExport && (
              <a
                href={`/api/reports/export?workflowId=${workflow.id}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#3985FF] px-3.5 py-2 text-xs font-medium text-white shadow-[0_6px_20px_-6px_rgba(57,133,255,0.5)] hover:bg-[#4c91ff]"
              >
                <Download className="h-3.5 w-3.5" />
                Download Verified CSV
              </a>
            )}
          </CardHeader>
          <CardContent className="text-xs text-[#9AA9BD]">
            {report.summaryText}
          </CardContent>
        </Card>
      )}

      {failureAnalysis && failureAnalysis.distribution.length > 0 && (
        <FailureChart
          data={failureAnalysis.distribution}
          title="Workflow Failure Reason Distribution"
          description="Grounded counts calculated directly from matched database records"
        />
      )}

      {transactions.length > 0 && (
        <Card>
          <CardHeader>
            <CardTitle>
              Matched Transaction Records ({transactions.length})
            </CardTitle>
          </CardHeader>
          <CardContent className="p-0">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Reference</TableHead>
                  <TableHead>Customer</TableHead>
                  <TableHead>Method</TableHead>
                  <TableHead>Amount</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Failure Reason</TableHead>
                  <TableHead>Retries</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {transactions.slice(0, 25).map((tx) => (
                  <TableRow key={tx.id}>
                    <TableCell className="font-mono text-[11px] text-[#65B7FF]">
                      {tx.transaction_reference}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-[#9AA9BD]">
                      {tx.customer_reference}
                    </TableCell>
                    <TableCell className="uppercase text-[#9AA9BD]">
                      {tx.payment_method}
                    </TableCell>
                    <TableCell className="font-semibold text-[#F4F7FC] tabular-nums">
                      {formatINR(tx.amount)}
                    </TableCell>
                    <TableCell>
                      <TransactionStatusBadge status={tx.status} />
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-[#9AA9BD]">
                      {tx.failure_reason ?? "—"}
                    </TableCell>
                    <TableCell className="tabular-nums">
                      {tx.retry_count}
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
