export type UserRole = "admin" | "analyst" | "operator";

export type TransactionStatus = "success" | "failed" | "pending";

export type PaymentMethod = "upi" | "card" | "netbanking" | "wallet";

export type FailureReason =
  | "INSUFFICIENT_FUNDS"
  | "BANK_TIMEOUT"
  | "GATEWAY_ERROR"
  | "INVALID_UPI_PIN"
  | "CARD_DECLINED"
  | "DAILY_LIMIT_EXCEEDED"
  | "NETWORK_FAILURE";

export type ActionName =
  | "fetch_transactions"
  | "filter_transactions"
  | "analyze_failure_reasons"
  | "calculate_failure_percentage"
  | "calculate_transaction_statistics"
  | "generate_report"
  | "retry_eligible_transactions"
  | "verify_transaction_status"
  | "export_report";

export type WorkflowNodeType =
  | "start"
  | "fetch_data"
  | "filter_data"
  | "analyze_data"
  | "generate_report"
  | "approval"
  | "execute"
  | "verify"
  | "end";

export type WorkflowStatus =
  | "pending"
  | "running"
  | "completed"
  | "failed"
  | "waiting_for_approval"
  | "cancelled";

export type ApprovalStatus = "pending" | "approved" | "rejected";

export type AuditOutcome = "success" | "failure" | "denied" | "pending";

export type AiSource = "gemini" | "deterministic_fallback";

export interface Profile {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  created_at: string;
}

export interface Transaction {
  id: string;
  transaction_reference: string;
  customer_reference: string;
  amount: number;
  currency: string;
  status: TransactionStatus;
  payment_method: PaymentMethod;
  failure_reason: string | null;
  retry_count: number;
  last_retry_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface PlannedActionStep {
  action: ActionName;
  parameters: Record<string, unknown>;
  description?: string;
}

export interface ExecutionPlan {
  intent: string;
  parameters: Record<string, unknown>;
  actions: PlannedActionStep[];
  requires_approval: boolean;
  explanation: string;
}

export interface WorkflowRecord {
  id: string;
  user_id: string;
  original_instruction: string;
  intent: string;
  status: WorkflowStatus;
  ai_source: AiSource;
  execution_plan: ExecutionPlan;
  result_summary: Record<string, unknown> | null;
  created_at: string;
  completed_at: string | null;
  profiles?: Pick<Profile, "full_name" | "email" | "role">;
}

export interface WorkflowStepRecord {
  id: string;
  workflow_id: string;
  step_order: number;
  node_type: WorkflowNodeType;
  step_name: string;
  action_name: string;
  parameters: Record<string, unknown>;
  status: WorkflowStatus;
  output: Record<string, unknown> | null;
  error_message: string | null;
  started_at: string | null;
  completed_at: string | null;
}

export interface ApprovalPreviewPayload {
  operation: string;
  affected_count: number;
  total_amount: number;
  currency: string;
  eligibility_summary: string;
  requester_role: UserRole;
  requester_email: string;
  eligible_transaction_refs: string[];
  requires_separate_approver: boolean;
}

export interface ApprovalRecord {
  id: string;
  workflow_id: string;
  requested_by: string;
  approved_by: string | null;
  status: ApprovalStatus;
  decision_reason: string | null;
  preview_payload: ApprovalPreviewPayload;
  created_at: string;
  decided_at: string | null;
  requester?: Pick<Profile, "full_name" | "email" | "role">;
  approver?: Pick<Profile, "full_name" | "email" | "role">;
  workflow?: Pick<WorkflowRecord, "id" | "original_instruction" | "intent" | "status">;
}

export interface AuditLogRecord {
  id: string;
  user_id: string;
  workflow_id: string | null;
  action: string;
  resource_type: string;
  resource_id: string;
  outcome: AuditOutcome;
  metadata: Record<string, unknown>;
  created_at: string;
  profile?: Pick<Profile, "full_name" | "email" | "role">;
}

export interface DashboardKPIs {
  totalTransactions: number;
  successfulTransactions: number;
  failedTransactions: number;
  pendingTransactions: number;
  totalAmount: number;
  successPercentage: number;
  failurePercentage: number;
  totalWorkflows: number;
  completedWorkflows: number;
  workflowSuccessRate: number;
}
