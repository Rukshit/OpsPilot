import type { OpsRepository } from "@/lib/database/repository";
import type { Transaction } from "@/types/opspilot";

export interface VerificationResult {
  verified: boolean;
  checkType: "count_match" | "retry_state" | "report_integrity" | "general";
  details: string;
  checkedAt: string;
  metrics: Record<string, unknown>;
}

export async function verifyExecutionState(
  repo: OpsRepository,
  params: {
    checkType?: "count_match" | "retry_state" | "report_integrity" | "general";
    dateRange?: "today" | "this_week" | "this_month" | "all";
    filterStatus?: "success" | "failed" | "pending";
    minAmount?: number;
    filteredTransactions: Transaction[];
    retriedUpdates?: Array<{
      id: string;
      expectedStatus: string;
      expectedRetryCount: number;
    }>;
    reportTotalCount?: number;
    reportTotalAmount?: number;
  }
): Promise<VerificationResult> {
  const checkedAt = new Date().toISOString();
  const checkType = params.checkType ?? "general";

  if (checkType === "retry_state" && params.retriedUpdates) {
    const ids = params.retriedUpdates.map((u) => u.id);
    if (ids.length === 0) {
      return {
        verified: true,
        checkType: "retry_state",
        details: "No eligible failed transactions required status updates.",
        checkedAt,
        metrics: { verifiedRecords: 0 },
      };
    }

    const dbRows = await repo.getTransactionsByIds(ids);
    const byId = new Map(dbRows.map((r) => [r.id, r]));

    const mismatches: string[] = [];
    for (const expected of params.retriedUpdates) {
      const actual = byId.get(expected.id);
      if (!actual) {
        mismatches.push(`Missing transaction ${expected.id}`);
      } else if (
        actual.status !== expected.expectedStatus ||
        actual.retry_count !== expected.expectedRetryCount ||
        !actual.last_retry_at
      ) {
        mismatches.push(
          `${actual.transaction_reference}: expected status=${expected.expectedStatus}, retry_count=${expected.expectedRetryCount}; got status=${actual.status}, retry_count=${actual.retry_count}`
        );
      }
    }

    return {
      verified: mismatches.length === 0,
      checkType: "retry_state",
      details:
        mismatches.length === 0
          ? `Independently re-queried PostgreSQL and verified ${dbRows.length} retried transaction statuses and retry counts.`
          : `Verification mismatch: ${mismatches.join("; ")}`,
      checkedAt,
      metrics: {
        verifiedRecords: dbRows.length,
        mismatches,
      },
    };
  }

  if (
    checkType === "report_integrity" &&
    typeof params.reportTotalCount === "number"
  ) {
    const actualSum = Number(
      params.filteredTransactions
        .reduce((s, t) => s + Number(t.amount), 0)
        .toFixed(2)
    );
    const expectedSum = Number((params.reportTotalAmount ?? 0).toFixed(2));
    const countMatches =
      params.filteredTransactions.length === params.reportTotalCount;
    const sumMatches = Math.abs(actualSum - expectedSum) <= 0.05;

    return {
      verified: countMatches && sumMatches,
      checkType: "report_integrity",
      details:
        countMatches && sumMatches
          ? `Report verified against source records: ${params.reportTotalCount} rows totaling ₹${expectedSum.toLocaleString("en-IN")}.`
          : `Report integrity mismatch: expected ${params.filteredTransactions.length} rows (₹${actualSum}), report had ${params.reportTotalCount} rows (₹${expectedSum}).`,
      checkedAt,
      metrics: {
        sourceCount: params.filteredTransactions.length,
        reportCount: params.reportTotalCount,
        sourceAmount: actualSum,
        reportAmount: expectedSum,
      },
    };
  }

  // Default / count_match verification: re-query DB directly to verify record existence
  const { transactions: dbCheck } = await repo.listTransactions({
    date_range: params.dateRange ?? "all",
    status: params.filterStatus,
    min_amount: params.minAmount,
    limit: 1000,
  });

  const idsInDb = new Set(dbCheck.map((t) => t.id));
  const missingFromDb = params.filteredTransactions.filter(
    (t) => !idsInDb.has(t.id)
  );

  return {
    verified: missingFromDb.length === 0,
    checkType: checkType === "count_match" ? "count_match" : "general",
    details:
      missingFromDb.length === 0
        ? `Verified ${params.filteredTransactions.length} working records against ${dbCheck.length} live PostgreSQL records.`
        : `Verification failed: ${missingFromDb.length} records not found in current PostgreSQL snapshot.`,
    checkedAt,
    metrics: {
      workingCount: params.filteredTransactions.length,
      dbSnapshotCount: dbCheck.length,
      missingCount: missingFromDb.length,
    },
  };
}
