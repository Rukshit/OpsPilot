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

  const transactions = (summary.transactions as Transaction[] | undefined) ?? [];
  const hasCsvExport = Boolean(summary.hasCsvExport);

  if (workflow.status === "failed" && failedStep) {
    return (
      <Card className="border-red-500/40 bg-red-950/20">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-red-300">
            <AlertTriangle className="h-4 w-4 text-red-400" />
            Workflow Execution Halted at Step: {failedStep.action_name}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-3 text-xs">
          <p className="text-red-200">{failedStep.error_message}</p>
          <p className="text-slate-400">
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
            <p className="text-amber-300">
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
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 text-xs ${
            verification.verified
              ? "border-emerald-500/35 bg-emerald-950/20 text-emerald-200"
              : "border-red-500/35 bg-red-950/20 text-red-200"
          }`}
        >
          <div className="flex items-start gap-2.5">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            <div>
              <p className="font-semibold">
                Independent Backend Verification:{" "}
                {verification.verified ? "PASSED" : "FAILED"}
              </p>
              <p className="mt-0.5 text-slate-300">{verification.details}</p>
            </div>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            {new Date(verification.checkedAt).toLocaleTimeString("en-IN")}
          </span>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="border-slate-800/80">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs text-slate-400">
              Matched Records
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-white">
            {Number(summary.matchedCount ?? transactions.length)}
          </CardContent>
        </Card>

        <Card className="border-slate-800/80">
          <CardHeader className="pb-1">
            <CardTitle className="text-xs text-slate-400">
              Total INR Volume
            </CardTitle>
          </CardHeader>
          <CardContent className="text-2xl font-semibold text-white">
            {formatINR(Number(summary.totalAmount ?? 0))}
          </CardContent>
        </Card>

        {failureRate && (
          <Card className="border-slate-800/80">
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-slate-400">
                Failure Percentage
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold text-red-400">
                {failureRate.failurePercentage}%
              </div>
              <p className="text-[11px] text-slate-400">
                {failureRate.failedCount} failed of {failureRate.totalCount} total
              </p>
            </CardContent>
          </Card>
        )}

        {failureAnalysis && (
          <Card className="border-slate-800/80">
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-slate-400">
                Top Failure Reason
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="font-mono text-base font-semibold text-amber-300">
                {failureAnalysis.mostCommonReason ?? "None"}
              </div>
              <p className="text-[11px] text-slate-400">
                {failureAnalysis.distribution[0]?.count ?? 0} occurrences
              </p>
            </CardContent>
          </Card>
        )}

        {retrySummary && (
          <Card className="border-slate-800/80">
            <CardHeader className="pb-1">
              <CardTitle className="text-xs text-slate-400">
                Simulated Retry Outcome
              </CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-xl font-semibold text-emerald-400">
                {retrySummary.recoveredCount} / {retrySummary.attemptedCount}{" "}
                Recovered
              </div>
              <p className="text-[11px] text-slate-400">
                {retrySummary.stillFailedCount} remained failed
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {report && (
        <Card className="border-slate-800/80">
          <CardHeader className="flex flex-row items-center justify-between gap-3">
            <div>
              <CardTitle className="flex items-center gap-2">
                <CheckCircle2 className="h-4 w-4 text-blue-400" />
                {report.title}
              </CardTitle>
            </div>
            {hasCsvExport && (
              <a
                href={`/api/reports/export?workflowId=${workflow.id}`}
                className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-500"
              >
                <Download className="h-3.5 w-3.5" />
                Download Verified CSV
              </a>
            )}
          </CardHeader>
          <CardContent className="text-xs text-slate-300">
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
        <Card className="border-slate-800/80">
          <CardHeader>
            <CardTitle>Matched Transaction Records ({transactions.length})</CardTitle>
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
                    <TableCell className="font-mono text-[11px] text-blue-300">
                      {tx.transaction_reference}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-slate-400">
                      {tx.customer_reference}
                    </TableCell>
                    <TableCell className="uppercase text-slate-300">
                      {tx.payment_method}
                    </TableCell>
                    <TableCell className="font-semibold text-white">
                      {formatINR(tx.amount)}
                    </TableCell>
                    <TableCell>
                      <TransactionStatusBadge status={tx.status} />
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-slate-400">
                      {tx.failure_reason ?? "—"}
                    </TableCell>
                    <TableCell>{tx.retry_count}</TableCell>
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
