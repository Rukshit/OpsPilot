import { ActionParametersSchemas } from "@/lib/ai/plan-schema";
import {
  computeDeterministicSimulatedRetryOutcome,
  isTransactionRetryEligible,
} from "@/lib/actions/retry-rules";
import type { OpsRepository } from "@/lib/database/repository";
import { verifyExecutionState, type VerificationResult } from "@/lib/engine/verifier";
import { isActionAllowedForRole } from "@/lib/rbac/permissions";
import type { ActionName, Transaction, UserRole } from "@/types/opspilot";

export interface ExecutionContext {
  repo: OpsRepository;
  userId: string;
  role: UserRole;
  workflowId: string;
  approvalGranted: boolean;
  dateRange: "today" | "this_week" | "this_month" | "all";
  filterStatus?: "success" | "failed" | "pending";
  minAmount?: number;
  allRangeTransactions: Transaction[];
  workingTransactions: Transaction[];
  failureAnalysis?: {
    totalFailed: number;
    mostCommonReason: string | null;
    distribution: Array<{
      reason: string;
      count: number;
      percentage: number;
      amount: number;
    }>;
  };
  failureRate?: {
    totalCount: number;
    failedCount: number;
    successCount: number;
    pendingCount: number;
    failurePercentage: number;
    successPercentage: number;
  };
  statistics?: {
    totalCount: number;
    totalAmount: number;
    averageAmount: number;
    byStatus: Record<string, { count: number; amount: number }>;
    byMethod: Record<string, { count: number; amount: number }>;
  };
  report?: {
    title: string;
    format: string;
    generatedAt: string;
    totalCount: number;
    totalAmount: number;
    summaryText: string;
    rows: Transaction[];
  };
  retriedUpdates?: Array<{
    id: string;
    transaction_reference: string;
    previousStatus: string;
    expectedStatus: string;
    expectedRetryCount: number;
    amount: number;
  }>;
  csvContent?: string;
  verification?: VerificationResult;
}

export type ActionHandler = (
  ctx: ExecutionContext,
  rawParams: Record<string, unknown>
) => Promise<Record<string, unknown>>;

function escapeCsv(value: unknown): string {
  const str = String(value ?? "");
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export const ACTION_REGISTRY: Record<ActionName, ActionHandler> = {
  async fetch_transactions(ctx, rawParams) {
    const params = ActionParametersSchemas.fetch_transactions.parse(rawParams) as {
      date_range?: "today" | "this_week" | "this_month" | "all";
      status?: "success" | "failed" | "pending";
      payment_method?: "upi" | "card" | "netbanking" | "wallet";
      min_amount?: number;
      max_amount?: number;
      limit?: number;
    };

    const dateRange = params.date_range ?? ctx.dateRange ?? "all";
    ctx.dateRange = dateRange;

    // Fetch full range first so percentage calculations always have an accurate denominator
    const { transactions: allRange } = await ctx.repo.listTransactions({
      date_range: dateRange,
      limit: params.limit ?? 1000,
    });
    ctx.allRangeTransactions = allRange;

    let working = allRange;
    if (params.status) {
      ctx.filterStatus = params.status;
      working = working.filter((t) => t.status === params.status);
    }
    if (params.payment_method) {
      working = working.filter((t) => t.payment_method === params.payment_method);
    }
    if (typeof params.min_amount === "number") {
      ctx.minAmount = params.min_amount;
      working = working.filter((t) => t.amount >= params.min_amount!);
    }
    if (typeof params.max_amount === "number") {
      working = working.filter((t) => t.amount <= params.max_amount!);
    }

    ctx.workingTransactions = working;

    return {
      date_range: dateRange,
      totalInRange: allRange.length,
      fetchedCount: working.length,
    };
  },

  async filter_transactions(ctx, rawParams) {
    const params = ActionParametersSchemas.filter_transactions.parse(rawParams) as {
      status?: "success" | "failed" | "pending";
      payment_method?: "upi" | "card" | "netbanking" | "wallet";
      min_amount?: number;
      max_amount?: number;
      failure_reason?: string;
      eligible_only?: boolean;
      unusual_only?: boolean;
    };

    if (ctx.allRangeTransactions.length === 0) {
      const { transactions } = await ctx.repo.listTransactions({
        date_range: ctx.dateRange,
        limit: 1000,
      });
      ctx.allRangeTransactions = transactions;
      ctx.workingTransactions = transactions;
    }

    let filtered = [...ctx.workingTransactions];
    if (params.status) {
      ctx.filterStatus = params.status;
      filtered = filtered.filter((t) => t.status === params.status);
    }
    if (params.payment_method) {
      filtered = filtered.filter(
        (t) => t.payment_method === params.payment_method
      );
    }
    if (typeof params.min_amount === "number") {
      ctx.minAmount = params.min_amount;
      filtered = filtered.filter((t) => t.amount >= params.min_amount!);
    }
    if (typeof params.max_amount === "number") {
      filtered = filtered.filter((t) => t.amount <= params.max_amount!);
    }
    if (params.failure_reason) {
      filtered = filtered.filter(
        (t) => t.failure_reason === params.failure_reason
      );
    }
    if (params.eligible_only) {
      filtered = filtered.filter((t) => isTransactionRetryEligible(t).eligible);
    }
    if (params.unusual_only) {
      filtered = filtered.filter(
        (t) => t.amount >= 50000 || t.retry_count >= 2
      );
    }

    ctx.workingTransactions = filtered;
    return {
      filteredCount: filtered.length,
      totalAmount: Number(
        filtered.reduce((s, t) => s + Number(t.amount), 0).toFixed(2)
      ),
    };
  },

  async analyze_failure_reasons(ctx, rawParams) {
    const params = ActionParametersSchemas.analyze_failure_reasons.parse(rawParams) as {
      top_n?: number;
    };

    const failedRows = ctx.workingTransactions.filter(
      (t) => t.status === "failed"
    );
    const groups = new Map<string, { count: number; amount: number }>();

    for (const tx of failedRows) {
      const key = tx.failure_reason ?? "UNKNOWN";
      const cur = groups.get(key) ?? { count: 0, amount: 0 };
      cur.count += 1;
      cur.amount = Number((cur.amount + Number(tx.amount)).toFixed(2));
      groups.set(key, cur);
    }

    const distribution = Array.from(groups.entries())
      .map(([reason, stats]) => ({
        reason,
        count: stats.count,
        amount: stats.amount,
        percentage:
          failedRows.length > 0
            ? Number(((stats.count / failedRows.length) * 100).toFixed(1))
            : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, params.top_n ?? 10);

    const mostCommonReason = distribution[0]?.reason ?? null;
    ctx.failureAnalysis = {
      totalFailed: failedRows.length,
      mostCommonReason,
      distribution,
    };

    return ctx.failureAnalysis;
  },

  async calculate_failure_percentage(ctx, rawParams) {
    ActionParametersSchemas.calculate_failure_percentage.parse(rawParams);

    const universe =
      ctx.allRangeTransactions.length > 0
        ? ctx.allRangeTransactions
        : ctx.workingTransactions;

    const totalCount = universe.length;
    const failedCount = universe.filter((t) => t.status === "failed").length;
    const successCount = universe.filter((t) => t.status === "success").length;
    const pendingCount = universe.filter((t) => t.status === "pending").length;

    const failurePercentage =
      totalCount > 0 ? Number(((failedCount / totalCount) * 100).toFixed(2)) : 0;
    const successPercentage =
      totalCount > 0
        ? Number(((successCount / totalCount) * 100).toFixed(2))
        : 0;

    ctx.failureRate = {
      totalCount,
      failedCount,
      successCount,
      pendingCount,
      failurePercentage,
      successPercentage,
    };

    return ctx.failureRate;
  },

  async calculate_transaction_statistics(ctx, rawParams) {
    ActionParametersSchemas.calculate_transaction_statistics.parse(rawParams);

    const rows = ctx.workingTransactions;
    const totalCount = rows.length;
    const totalAmount = Number(
      rows.reduce((s, t) => s + Number(t.amount), 0).toFixed(2)
    );
    const averageAmount =
      totalCount > 0 ? Number((totalAmount / totalCount).toFixed(2)) : 0;

    const byStatus: Record<string, { count: number; amount: number }> = {};
    const byMethod: Record<string, { count: number; amount: number }> = {};

    for (const tx of rows) {
      byStatus[tx.status] ??= { count: 0, amount: 0 };
      byStatus[tx.status].count += 1;
      byStatus[tx.status].amount = Number(
        (byStatus[tx.status].amount + Number(tx.amount)).toFixed(2)
      );

      byMethod[tx.payment_method] ??= { count: 0, amount: 0 };
      byMethod[tx.payment_method].count += 1;
      byMethod[tx.payment_method].amount = Number(
        (byMethod[tx.payment_method].amount + Number(tx.amount)).toFixed(2)
      );
    }

    ctx.statistics = {
      totalCount,
      totalAmount,
      averageAmount,
      byStatus,
      byMethod,
    };

    return ctx.statistics;
  },

  async generate_report(ctx, rawParams) {
    const params = ActionParametersSchemas.generate_report.parse(rawParams) as {
      format?: "summary" | "detailed" | "csv";
      title?: string;
    };

    const rows = ctx.workingTransactions;
    const totalAmount = Number(
      rows.reduce((s, t) => s + Number(t.amount), 0).toFixed(2)
    );

    const parts: string[] = [
      `Processed ${rows.length} matching records totaling ₹${totalAmount.toLocaleString("en-IN")}.`,
    ];
    if (ctx.failureRate) {
      parts.push(
        `Failure rate is ${ctx.failureRate.failurePercentage}% (${ctx.failureRate.failedCount} of ${ctx.failureRate.totalCount}).`
      );
    }
    if (ctx.failureAnalysis?.mostCommonReason) {
      parts.push(
        `Most common failure reason: ${ctx.failureAnalysis.mostCommonReason} (${ctx.failureAnalysis.distribution[0]?.count ?? 0} occurrences).`
      );
    }

    ctx.report = {
      title: params.title ?? "OpsPilot Payment Operations Report",
      format: params.format ?? "summary",
      generatedAt: new Date().toISOString(),
      totalCount: rows.length,
      totalAmount,
      summaryText: parts.join(" "),
      rows,
    };

    return {
      title: ctx.report.title,
      format: ctx.report.format,
      totalCount: ctx.report.totalCount,
      totalAmount: ctx.report.totalAmount,
      summaryText: ctx.report.summaryText,
    };
  },

  async retry_eligible_transactions(ctx, rawParams) {
    if (!ctx.approvalGranted) {
      throw new Error(
        "Approval required: retry_eligible_transactions cannot execute without an approved decision."
      );
    }

    const params = ActionParametersSchemas.retry_eligible_transactions.parse(
      rawParams
    ) as {
      max_retries?: number;
      dry_run?: boolean;
    };

    const eligible = ctx.workingTransactions
      .filter((t) => isTransactionRetryEligible(t).eligible)
      .slice(0, params.max_retries ?? 50);

    const updates: NonNullable<ExecutionContext["retriedUpdates"]> = [];
    const nowIso = new Date().toISOString();
    const updatedRows: Transaction[] = [];

    for (const tx of eligible) {
      const sim = computeDeterministicSimulatedRetryOutcome(tx);
      const nextRetryCount = tx.retry_count + 1;

      if (!params.dry_run) {
        const updated = await ctx.repo.updateTransactionAfterRetry(tx.id, {
          status: sim.nextStatus,
          failure_reason: sim.nextFailureReason,
          retry_count: nextRetryCount,
          last_retry_at: nowIso,
        });
        updatedRows.push(updated);
      }

      updates.push({
        id: tx.id,
        transaction_reference: tx.transaction_reference,
        previousStatus: tx.status,
        expectedStatus: sim.nextStatus,
        expectedRetryCount: nextRetryCount,
        amount: tx.amount,
      });
    }

    if (updatedRows.length > 0) {
      ctx.workingTransactions = updatedRows;
    }
    ctx.retriedUpdates = updates;

    const recoveredCount = updates.filter(
      (u) => u.expectedStatus === "success"
    ).length;
    const stillFailedCount = updates.length - recoveredCount;

    return {
      attemptedCount: updates.length,
      recoveredCount,
      stillFailedCount,
      totalAttemptedAmount: Number(
        updates.reduce((s, u) => s + Number(u.amount), 0).toFixed(2)
      ),
      updatedReferences: updates.map((u) => ({
        reference: u.transaction_reference,
        status: u.expectedStatus,
        retryCount: u.expectedRetryCount,
      })),
    };
  },

  async verify_transaction_status(ctx, rawParams) {
    const params = ActionParametersSchemas.verify_transaction_status.parse(
      rawParams
    ) as {
      check_type?: "count_match" | "retry_state" | "report_integrity";
    };

    const verification = await verifyExecutionState(ctx.repo, {
      checkType: params.check_type ?? "general",
      dateRange: ctx.dateRange,
      filterStatus: ctx.filterStatus,
      minAmount: ctx.minAmount,
      filteredTransactions: ctx.workingTransactions,
      retriedUpdates: ctx.retriedUpdates?.map((u) => ({
        id: u.id,
        expectedStatus: u.expectedStatus,
        expectedRetryCount: u.expectedRetryCount,
      })),
      reportTotalCount: ctx.report?.totalCount,
      reportTotalAmount: ctx.report?.totalAmount,
    });

    ctx.verification = verification;
    if (!verification.verified) {
      throw new Error(verification.details);
    }

    return verification as unknown as Record<string, unknown>;
  },

  async export_report(ctx, rawParams) {
    ActionParametersSchemas.export_report.parse(rawParams);

    const rows = ctx.report?.rows ?? ctx.workingTransactions;
    const headers = [
      "transaction_reference",
      "customer_reference",
      "amount",
      "currency",
      "status",
      "payment_method",
      "failure_reason",
      "retry_count",
      "created_at",
    ];
    const lines = [
      headers.join(","),
      ...rows.map((r) =>
        [
          escapeCsv(r.transaction_reference),
          escapeCsv(r.customer_reference),
          escapeCsv(r.amount),
          escapeCsv(r.currency),
          escapeCsv(r.status),
          escapeCsv(r.payment_method),
          escapeCsv(r.failure_reason ?? ""),
          escapeCsv(r.retry_count),
          escapeCsv(r.created_at),
        ].join(",")
      ),
    ];

    ctx.csvContent = lines.join("\n");

    return {
      format: "csv",
      rowCount: rows.length,
      byteLength: Buffer.byteLength(ctx.csvContent, "utf8"),
      downloadPath: `/api/reports/export?workflowId=${ctx.workflowId}`,
    };
  },
};

export function assertActionRegisteredAndAuthorized(
  actionName: string,
  role: UserRole
): asserts actionName is ActionName {
  if (!(actionName in ACTION_REGISTRY)) {
    throw new Error(`Action '${actionName}' is not in the allowlisted registry.`);
  }
  if (!isActionAllowedForRole(role, actionName as ActionName)) {
    throw new Error(
      `Role '${role}' is not authorized to execute action '${actionName}'.`
    );
  }
}
