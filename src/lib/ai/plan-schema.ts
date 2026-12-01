import { z } from "zod";
import type { ActionName, WorkflowNodeType } from "@/types/opspilot";

export const ALLOWED_ACTIONS = [
  "fetch_transactions",
  "filter_transactions",
  "analyze_failure_reasons",
  "calculate_failure_percentage",
  "calculate_transaction_statistics",
  "generate_report",
  "retry_eligible_transactions",
  "verify_transaction_status",
  "export_report",
] as const;

export const ActionNameSchema = z.enum(ALLOWED_ACTIONS);

export const DateRangeSchema = z.enum([
  "today",
  "this_week",
  "this_month",
  "all",
]);

export const TransactionStatusSchema = z.enum([
  "success",
  "failed",
  "pending",
]);

export const PaymentMethodSchema = z.enum([
  "upi",
  "card",
  "netbanking",
  "wallet",
]);

export const ActionParametersSchemas: Record<ActionName, z.ZodTypeAny> = {
  fetch_transactions: z
    .object({
      date_range: DateRangeSchema.optional(),
      status: TransactionStatusSchema.optional(),
      payment_method: PaymentMethodSchema.optional(),
      min_amount: z.number().nonnegative().optional(),
      max_amount: z.number().nonnegative().optional(),
      limit: z.number().int().min(1).max(1000).optional(),
    })
    .passthrough(),
  filter_transactions: z
    .object({
      status: TransactionStatusSchema.optional(),
      payment_method: PaymentMethodSchema.optional(),
      min_amount: z.number().nonnegative().optional(),
      max_amount: z.number().nonnegative().optional(),
      failure_reason: z.string().max(100).optional(),
      eligible_only: z.boolean().optional(),
      unusual_only: z.boolean().optional(),
    })
    .passthrough(),
  analyze_failure_reasons: z
    .object({
      top_n: z.number().int().min(1).max(20).optional(),
    })
    .passthrough(),
  calculate_failure_percentage: z.object({}).passthrough(),
  calculate_transaction_statistics: z
    .object({
      group_by: z.enum(["status", "payment_method", "day"]).optional(),
    })
    .passthrough(),
  generate_report: z
    .object({
      format: z.enum(["summary", "detailed", "csv"]).optional(),
      title: z.string().max(160).optional(),
    })
    .passthrough(),
  retry_eligible_transactions: z
    .object({
      max_retries: z.number().int().min(1).max(50).optional(),
      dry_run: z.boolean().optional(),
    })
    .passthrough(),
  verify_transaction_status: z
    .object({
      expected_status: TransactionStatusSchema.optional(),
      check_type: z
        .enum(["count_match", "retry_state", "report_integrity"])
        .optional(),
    })
    .passthrough(),
  export_report: z
    .object({
      format: z.enum(["csv"]).default("csv"),
    })
    .passthrough(),
};

export const PlannedActionSchema = z
  .object({
    action: ActionNameSchema,
    parameters: z.record(z.string(), z.unknown()).default({}),
    description: z.string().max(240).optional(),
  })
  .superRefine((val, ctx) => {
    const schema = ActionParametersSchemas[val.action];
    const res = schema.safeParse(val.parameters);
    if (!res.success) {
      ctx.addIssue({
        code: "custom",
        message: `Invalid parameters for action '${val.action}': ${res.error.issues
          .map((i) => i.message)
          .join(", ")}`,
      });
    }
  });

export const PlannedWorkflowSchema = z.object({
  status: z.literal("planned").default("planned"),
  intent: z.string().min(2).max(80),
  parameters: z.record(z.string(), z.unknown()).default({}),
  actions: z.array(PlannedActionSchema).min(1).max(10),
  requires_approval: z.boolean().default(false),
  explanation: z.string().min(3).max(500),
});

export const ClarificationWorkflowSchema = z.object({
  status: z.literal("clarification_needed"),
  intent: z.string().default("AMBIGUOUS_INSTRUCTION"),
  clarification_question: z.string().min(5).max(400),
  missing_parameters: z.array(z.string()).default([]),
  explanation: z.string().min(3).max(500),
});

export const UnsupportedWorkflowSchema = z.object({
  status: z.literal("unsupported"),
  intent: z.string().default("UNSUPPORTED_OPERATION"),
  unsupported_reason: z.string().min(5).max(400),
  supported_actions: z.array(z.string()).default([...ALLOWED_ACTIONS]),
  explanation: z.string().min(3).max(500),
});

export const AiPlannerOutputSchema = z.discriminatedUnion("status", [
  PlannedWorkflowSchema,
  ClarificationWorkflowSchema,
  UnsupportedWorkflowSchema,
]);

export type AiPlannerOutput = z.infer<typeof AiPlannerOutputSchema>;

function stripNulls(value: unknown): unknown {
  if (Array.isArray(value)) {
    return value.map(stripNulls);
  }
  if (value && typeof value === "object") {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== null && v !== undefined) {
        out[k] = stripNulls(v);
      }
    }
    return out;
  }
  return value;
}

export function parseAndValidateAiJson(rawText: string): {
  ok: boolean;
  data?: AiPlannerOutput;
  error?: string;
} {
  let parsedJson: unknown;
  try {
    const cleaned = rawText
      .trim()
      .replace(/^```json\s*/i, "")
      .replace(/^```\s*/i, "")
      .replace(/```$/i, "")
      .trim();
    parsedJson = stripNulls(JSON.parse(cleaned));
  } catch (err) {
    return {
      ok: false,
      error:
        err instanceof Error
          ? `Malformed JSON from AI: ${err.message}`
          : "Malformed JSON from AI",
    };
  }

  // Normalize legacy shape without explicit status field if needed
  if (
    parsedJson &&
    typeof parsedJson === "object" &&
    !("status" in parsedJson) &&
    "actions" in parsedJson
  ) {
    parsedJson = { status: "planned", ...(parsedJson as Record<string, unknown>) };
  }

  const validated = AiPlannerOutputSchema.safeParse(parsedJson);
  if (!validated.success) {
    return {
      ok: false,
      error: validated.error.issues
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; "),
    };
  }

  // Enforce server-side policy: retry_eligible_transactions ALWAYS requires approval
  if (
    validated.data.status === "planned" &&
    validated.data.actions.some(
      (a) => a.action === "retry_eligible_transactions"
    )
  ) {
    validated.data.requires_approval = true;
  }

  return { ok: true, data: validated.data };
}

export function mapActionToNodeType(action: ActionName): WorkflowNodeType {
  switch (action) {
    case "fetch_transactions":
      return "fetch_data";
    case "filter_transactions":
      return "filter_data";
    case "analyze_failure_reasons":
    case "calculate_failure_percentage":
    case "calculate_transaction_statistics":
      return "analyze_data";
    case "generate_report":
    case "export_report":
      return "generate_report";
    case "retry_eligible_transactions":
      return "execute";
    case "verify_transaction_status":
      return "verify";
  }
}

export const ACTION_DESCRIPTIONS: Record<ActionName, string> = {
  fetch_transactions: "Retrieve transaction records from PostgreSQL",
  filter_transactions: "Apply status, threshold, or eligibility filters",
  analyze_failure_reasons: "Group failures and rank root causes",
  calculate_failure_percentage: "Compute failure rate against total dataset",
  calculate_transaction_statistics: "Calculate volume, counts, and channel splits",
  generate_report: "Assemble structured summary & report dataset",
  retry_eligible_transactions:
    "Execute simulated deterministic retries (approval required)",
  verify_transaction_status:
    "Independently verify database state against expected outputs",
  export_report: "Prepare verified CSV download payload",
};
