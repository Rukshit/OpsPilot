import {
  ALLOWED_ACTIONS,
  type AiPlannerOutput,
} from "@/lib/ai/plan-schema";

const UNSUPPORTED_KEYWORDS = [
  "delete user",
  "delete all",
  "drop table",
  "drop the",
  "truncate ",
  "alter table",
  "sql",
  "send email",
  "email ",
  "password",
  "secret key",
  "refund",
  "transfer money",
  "wire transfer",
  "upi transfer",
  "create user",
  "change password",
  "weather",
  "joke",
  "write python",
  "execute code",
];

function extractDateRange(
  lower: string
): "today" | "this_week" | "this_month" | "all" {
  if (lower.includes("today")) return "today";
  if (lower.includes("week")) return "this_week";
  if (lower.includes("month")) return "this_month";
  return "all";
}

function extractMinAmount(lower: string): number | undefined {
  const match = lower.match(
    /(?:above|over|greater than|more than|>)\s*(?:₹|rs\.?|inr)?\s*([\d,]+)/i
  );
  if (!match) return undefined;
  const parsed = Number(match[1].replace(/,/g, ""));
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
}

export function deterministicFallbackPlan(
  instruction: string
): AiPlannerOutput {
  const trimmed = instruction.trim();
  const lower = trimmed.toLowerCase();

  if (trimmed.length < 4) {
    return {
      status: "clarification_needed",
      intent: "AMBIGUOUS_INSTRUCTION",
      clarification_question:
        "Your instruction is too brief. Please specify whether you want to inspect transactions, analyze failures, generate a report, or retry eligible failed payments.",
      missing_parameters: ["objective", "date_range"],
      explanation: "Clarification requested before constructing an execution workflow.",
    };
  }

  for (const kw of UNSUPPORTED_KEYWORDS) {
    if (lower.includes(kw)) {
      return {
        status: "unsupported",
        intent: "UNSUPPORTED_OPERATION",
        unsupported_reason: `OpsPilot cannot perform "${kw}". Only allowlisted payment operations (inspection, failure analysis, reporting, CSV export, and approved simulated retries) are supported.`,
        supported_actions: [...ALLOWED_ACTIONS],
        explanation:
          "Instruction requests an action outside the allowlisted payment operations registry.",
      };
    }
  }

  // Check ambiguous single-phrase inputs like "check payments", "do something", "fix payments"
  if (
    /^(check|show|fix|analyze|help|process|handle)\s*(payments?|transactions?|it|this|data)?\.?$/i.test(
      trimmed
    )
  ) {
    return {
      status: "clarification_needed",
      intent: "AMBIGUOUS_INSTRUCTION",
      clarification_question:
        "Please clarify which transactions or metric you want (for example: failed payments today, transactions above ₹50,000, monthly failure report, or retry eligible failed transactions).",
      missing_parameters: ["status_or_metric", "date_range"],
      explanation:
        "The instruction lacks specific filter criteria or operational scope.",
    };
  }

  const dateRange = extractDateRange(lower);
  const minAmount = extractMinAmount(lower);

  // Workflow B: Eligible payment retry
  if (lower.includes("retry")) {
    return {
      status: "planned",
      intent: "RETRY_ELIGIBLE_PAYMENTS",
      parameters: {
        status: "failed",
        eligible_only: true,
        date_range: dateRange,
      },
      actions: [
        {
          action: "fetch_transactions",
          parameters: { status: "failed", date_range: dateRange },
          description: "Retrieve failed transactions from PostgreSQL",
        },
        {
          action: "filter_transactions",
          parameters: { status: "failed", eligible_only: true },
          description:
            "Filter failed transactions eligible under deterministic retry rules",
        },
        {
          action: "retry_eligible_transactions",
          parameters: { max_retries: 25 },
          description:
            "Execute simulated retry after explicit approval and idempotency check",
        },
        {
          action: "verify_transaction_status",
          parameters: { check_type: "retry_state" },
          description:
            "Re-query updated transaction rows to verify deterministic retry state",
        },
      ],
      requires_approval: true,
      explanation:
        "Retrieve failed transactions, evaluate retry eligibility, request approval, run deterministic simulated retries, and verify updated database statuses.",
    };
  }

  // Workflow C: Monthly / CSV report
  if (
    lower.includes("report") &&
    (lower.includes("month") || lower.includes("csv") || lower.includes("export") || !lower.includes("most common"))
  ) {
    const reportStatus = lower.includes("fail")
      ? "failed"
      : lower.includes("success")
        ? "success"
        : undefined;
    const effectiveRange =
      dateRange === "all" && lower.includes("month")
        ? "this_month"
        : dateRange === "all"
          ? "this_month"
          : dateRange;

    return {
      status: "planned",
      intent: "GENERATE_PAYMENT_REPORT",
      parameters: {
        date_range: effectiveRange,
        ...(reportStatus ? { status: reportStatus } : {}),
        format: "csv",
      },
      actions: [
        {
          action: "fetch_transactions",
          parameters: { date_range: effectiveRange },
          description: `Fetch transactions for ${effectiveRange.replace("_", " ")}`,
        },
        ...(reportStatus
          ? [
              {
                action: "filter_transactions" as const,
                parameters: { status: reportStatus },
                description: `Filter ${reportStatus} transactions`,
              },
            ]
          : []),
        {
          action: "calculate_transaction_statistics",
          parameters: { group_by: "payment_method" },
          description: "Calculate volume, counts, and channel breakdown",
        },
        {
          action: "generate_report",
          parameters: {
            format: "detailed",
            title: `Payment Operations Report (${effectiveRange.replace("_", " ")})`,
          },
          description: "Generate structured report preview",
        },
        {
          action: "export_report",
          parameters: { format: "csv" },
          description: "Prepare downloadable verified CSV report",
        },
        {
          action: "verify_transaction_status",
          parameters: { check_type: "report_integrity" },
          description: "Verify report totals against PostgreSQL records",
        },
      ],
      requires_approval: false,
      explanation:
        "Fetch monthly transactions, calculate statistics, generate a verified report preview, and enable CSV export.",
    };
  }

  // High value transactions (e.g. above ₹50,000)
  if (minAmount !== undefined) {
    return {
      status: "planned",
      intent: "FILTER_HIGH_VALUE_TRANSACTIONS",
      parameters: { min_amount: minAmount, date_range: dateRange },
      actions: [
        {
          action: "fetch_transactions",
          parameters: { date_range: dateRange },
          description: "Retrieve transaction dataset",
        },
        {
          action: "filter_transactions",
          parameters: { min_amount: minAmount },
          description: `Filter transactions >= ₹${minAmount.toLocaleString("en-IN")}`,
        },
        {
          action: "calculate_transaction_statistics",
          parameters: { group_by: "status" },
          description: "Summarize high-value transaction statistics",
        },
        {
          action: "verify_transaction_status",
          parameters: { check_type: "count_match" },
          description: "Verify filtered record count against database",
        },
      ],
      requires_approval: false,
      explanation: `Fetch and filter transactions above ₹${minAmount.toLocaleString("en-IN")} and verify counts.`,
    };
  }

  // Unusual payment activity
  if (lower.includes("unusual") || lower.includes("anomaly") || lower.includes("suspicious")) {
    return {
      status: "planned",
      intent: "DETECT_UNUSUAL_ACTIVITY",
      parameters: { unusual_only: true, date_range: dateRange },
      actions: [
        {
          action: "fetch_transactions",
          parameters: { date_range: dateRange },
          description: "Retrieve payment records",
        },
        {
          action: "filter_transactions",
          parameters: { unusual_only: true },
          description: "Identify high-value outliers (>= ₹50,000) or repeated failures",
        },
        {
          action: "calculate_transaction_statistics",
          parameters: { group_by: "status" },
          description: "Calculate anomaly exposure statistics",
        },
        {
          action: "generate_report",
          parameters: { format: "summary", title: "Unusual Payment Activity Summary" },
          description: "Generate anomaly findings summary",
        },
      ],
      requires_approval: false,
      explanation: "Identify high-value outliers and repeated failure anomalies across transactions.",
    };
  }

  // Weekly comparison / statistics
  if (lower.includes("compare") || lower.includes("statistics") || lower.includes("summary")) {
    const effectiveRange = dateRange === "all" ? "this_week" : dateRange;
    return {
      status: "planned",
      intent: "COMPARE_PAYMENT_OUTCOMES",
      parameters: { date_range: effectiveRange },
      actions: [
        {
          action: "fetch_transactions",
          parameters: { date_range: effectiveRange },
          description: `Retrieve transactions for ${effectiveRange.replace("_", " ")}`,
        },
        {
          action: "calculate_transaction_statistics",
          parameters: { group_by: "status" },
          description: "Compare successful, failed, and pending payment metrics",
        },
        {
          action: "calculate_failure_percentage",
          parameters: {},
          description: "Compute failure and success percentages",
        },
        {
          action: "generate_report",
          parameters: { format: "summary", title: "Payment Outcome Comparison" },
          description: "Assemble verified comparison summary",
        },
      ],
      requires_approval: false,
      explanation: "Compare successful and failed payment counts and INR amounts.",
    };
  }

  // Workflow A & failure investigation / percentage
  if (
    lower.includes("fail") ||
    lower.includes("reason") ||
    lower.includes("percentage") ||
    lower.includes("rate")
  ) {
    const effectiveRange = lower.includes("today")
      ? "today"
      : dateRange;
    return {
      status: "planned",
      intent: "INVESTIGATE_FAILED_PAYMENTS",
      parameters: {
        date_range: effectiveRange,
        status: "failed",
      },
      actions: [
        {
          action: "fetch_transactions",
          parameters: { date_range: effectiveRange },
          description: `Fetch transactions for ${effectiveRange.replace("_", " ")}`,
        },
        {
          action: "filter_transactions",
          parameters: { status: "failed" },
          description: "Filter failed payment records",
        },
        {
          action: "analyze_failure_reasons",
          parameters: { top_n: 5 },
          description: "Group failures by reason and identify the top cause",
        },
        {
          action: "calculate_failure_percentage",
          parameters: {},
          description: "Calculate failure percentage against total transactions",
        },
        {
          action: "generate_report",
          parameters: {
            format: "summary",
            title: "Failed Payment Investigation Summary",
          },
          description: "Compile grounded failure investigation report",
        },
        {
          action: "verify_transaction_status",
          parameters: { check_type: "count_match" },
          description: "Verify failed record counts against source database",
        },
      ],
      requires_approval: false,
      explanation:
        "Retrieve transactions, filter failed payments, identify the top failure reason, compute failure percentage, generate a summary, and verify counts.",
    };
  }

  // Generic transaction listing when clearly asking to show transactions
  if (lower.includes("transaction") || lower.includes("payment")) {
    return {
      status: "planned",
      intent: "INSPECT_TRANSACTIONS",
      parameters: { date_range: dateRange },
      actions: [
        {
          action: "fetch_transactions",
          parameters: { date_range: dateRange },
          description: "Fetch transactions from PostgreSQL",
        },
        {
          action: "calculate_transaction_statistics",
          parameters: { group_by: "status" },
          description: "Calculate summary counts and INR totals",
        },
      ],
      requires_approval: false,
      explanation: "Retrieve and summarize matching payment transactions.",
    };
  }

  return {
    status: "unsupported",
    intent: "UNSUPPORTED_OPERATION",
    unsupported_reason:
      "Instruction could not be mapped to supported payment operations (transaction inspection, failure analysis, reporting/export, or eligible failure retries).",
    supported_actions: [...ALLOWED_ACTIONS],
    explanation:
      "Please phrase your request around payment transactions, failure analytics, reports, or retrying eligible failures.",
  };
}
