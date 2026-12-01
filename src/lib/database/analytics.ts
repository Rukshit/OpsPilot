import type {
  DashboardKPIs,
  Transaction,
  WorkflowRecord,
} from "@/types/opspilot";

export interface VolumeSeriesPoint {
  date: string;
  success: number;
  failed: number;
  pending: number;
  amount: number;
}

export interface FailureReasonPoint {
  reason: string;
  count: number;
  percentage: number;
  amount: number;
}

export function computeDashboardAnalytics(
  transactions: Transaction[],
  workflows: WorkflowRecord[]
) {
  const totalTransactions = transactions.length;
  const successfulTransactions = transactions.filter(
    (t) => t.status === "success"
  ).length;
  const failedTransactions = transactions.filter(
    (t) => t.status === "failed"
  ).length;
  const pendingTransactions = transactions.filter(
    (t) => t.status === "pending"
  ).length;
  const totalAmount = transactions.reduce((sum, t) => sum + Number(t.amount), 0);

  const successPercentage =
    totalTransactions > 0
      ? Number(((successfulTransactions / totalTransactions) * 100).toFixed(2))
      : 0;
  const failurePercentage =
    totalTransactions > 0
      ? Number(((failedTransactions / totalTransactions) * 100).toFixed(2))
      : 0;

  const totalWorkflows = workflows.length;
  const completedWorkflows = workflows.filter(
    (w) => w.status === "completed"
  ).length;
  const workflowSuccessRate =
    totalWorkflows > 0
      ? Number(((completedWorkflows / totalWorkflows) * 100).toFixed(1))
      : 0;

  const kpis: DashboardKPIs = {
    totalTransactions,
    successfulTransactions,
    failedTransactions,
    pendingTransactions,
    totalAmount: Number(totalAmount.toFixed(2)),
    successPercentage,
    failurePercentage,
    totalWorkflows,
    completedWorkflows,
    workflowSuccessRate,
  };

  // Group by day (last 14 active dates for crisp chart readability)
  const byDate = new Map<string, VolumeSeriesPoint>();
  for (const tx of transactions) {
    const day = tx.created_at.slice(0, 10);
    const point = byDate.get(day) ?? {
      date: day,
      success: 0,
      failed: 0,
      pending: 0,
      amount: 0,
    };
    point[tx.status] += 1;
    point.amount = Number((point.amount + Number(tx.amount)).toFixed(2));
    byDate.set(day, point);
  }
  const volumeSeries = Array.from(byDate.values())
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-14);

  // Failure reason distribution
  const failedOnly = transactions.filter((t) => t.status === "failed");
  const reasonMap = new Map<string, { count: number; amount: number }>();
  for (const tx of failedOnly) {
    const reason = tx.failure_reason ?? "UNKNOWN";
    const entry = reasonMap.get(reason) ?? { count: 0, amount: 0 };
    entry.count += 1;
    entry.amount = Number((entry.amount + Number(tx.amount)).toFixed(2));
    reasonMap.set(reason, entry);
  }

  const failureDistribution: FailureReasonPoint[] = Array.from(
    reasonMap.entries()
  )
    .map(([reason, stats]) => ({
      reason,
      count: stats.count,
      amount: stats.amount,
      percentage:
        failedOnly.length > 0
          ? Number(((stats.count / failedOnly.length) * 100).toFixed(1))
          : 0,
    }))
    .sort((a, b) => b.count - a.count);

  return {
    kpis,
    volumeSeries,
    failureDistribution,
    recentTransactions: transactions.slice(0, 8),
    recentWorkflows: workflows.slice(0, 6),
  };
}
