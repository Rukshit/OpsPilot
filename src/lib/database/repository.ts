import type {
  AiSource,
  ApprovalPreviewPayload,
  ApprovalRecord,
  ApprovalStatus,
  AuditLogRecord,
  AuditOutcome,
  ExecutionPlan,
  Profile,
  Transaction,
  TransactionStatus,
  UserRole,
  WorkflowNodeType,
  WorkflowRecord,
  WorkflowStatus,
  WorkflowStepRecord,
} from "@/types/opspilot";

export interface TransactionQueryFilter {
  status?: TransactionStatus;
  payment_method?: string;
  date_range?: "today" | "this_week" | "this_month" | "all";
  min_amount?: number;
  max_amount?: number;
  failure_reason?: string;
  search?: string;
  page?: number;
  limit?: number;
}

export interface CreateWorkflowInput {
  user_id: string;
  original_instruction: string;
  intent: string;
  status: WorkflowStatus;
  ai_source: AiSource;
  execution_plan: ExecutionPlan;
}

export interface CreateWorkflowStepInput {
  workflow_id: string;
  step_order: number;
  node_type: WorkflowNodeType;
  step_name: string;
  action_name: string;
  parameters: Record<string, unknown>;
  status: WorkflowStatus;
}

export interface AuditLogFilter {
  userId?: string;
  action?: string;
  outcome?: AuditOutcome;
  workflowId?: string;
  from?: string;
  to?: string;
  search?: string;
  limit?: number;
}

export interface OpsRepository {
  listTransactions(
    filter: TransactionQueryFilter
  ): Promise<{ transactions: Transaction[]; total: number }>;
  getTransactionsByIds(ids: string[]): Promise<Transaction[]>;
  updateTransactionAfterRetry(
    id: string,
    patch: {
      status: TransactionStatus;
      failure_reason: string | null;
      retry_count: number;
      last_retry_at: string;
    }
  ): Promise<Transaction>;

  createWorkflow(input: CreateWorkflowInput): Promise<WorkflowRecord>;
  getWorkflowById(id: string): Promise<WorkflowRecord | null>;
  listWorkflows(options?: {
    userId?: string;
    status?: WorkflowStatus;
    limit?: number;
  }): Promise<WorkflowRecord[]>;
  updateWorkflow(
    id: string,
    patch: Partial<
      Pick<WorkflowRecord, "status" | "result_summary" | "completed_at">
    >
  ): Promise<WorkflowRecord>;

  createWorkflowSteps(
    steps: CreateWorkflowStepInput[]
  ): Promise<WorkflowStepRecord[]>;
  getWorkflowSteps(workflowId: string): Promise<WorkflowStepRecord[]>;
  updateWorkflowStep(
    stepId: string,
    patch: Partial<
      Pick<
        WorkflowStepRecord,
        "status" | "output" | "error_message" | "started_at" | "completed_at"
      >
    >
  ): Promise<WorkflowStepRecord>;

  createApproval(input: {
    workflow_id: string;
    requested_by: string;
    preview_payload: ApprovalPreviewPayload;
  }): Promise<ApprovalRecord>;
  getApprovalById(id: string): Promise<ApprovalRecord | null>;
  getApprovalByWorkflowId(workflowId: string): Promise<ApprovalRecord | null>;
  listApprovals(options?: {
    requestedBy?: string;
    status?: ApprovalStatus;
  }): Promise<ApprovalRecord[]>;
  decideApproval(
    id: string,
    patch: {
      approved_by: string;
      status: "approved" | "rejected";
      decision_reason: string | null;
      decided_at: string;
    }
  ): Promise<ApprovalRecord>;

  createAuditLog(input: {
    user_id: string;
    workflow_id: string | null;
    action: string;
    resource_type: string;
    resource_id: string;
    outcome: AuditOutcome;
    metadata: Record<string, unknown>;
  }): Promise<AuditLogRecord>;
  listAuditLogs(filter: AuditLogFilter): Promise<AuditLogRecord[]>;

  claimIdempotencyKey(
    key: string,
    workflowId: string,
    userId: string
  ): Promise<{
    claimed: boolean;
    existingPayload: Record<string, unknown> | null;
  }>;
  saveIdempotencyResponse(
    key: string,
    payload: Record<string, unknown>
  ): Promise<void>;

  listProfiles(): Promise<Profile[]>;
  updateProfileRole(userId: string, role: UserRole): Promise<Profile>;
}

export function resolveDateRangeStart(
  dateRange?: "today" | "this_week" | "this_month" | "all",
  now = new Date()
): string | null {
  if (!dateRange || dateRange === "all") return null;
  const start = new Date(now);
  if (dateRange === "today") {
    start.setUTCHours(0, 0, 0, 0);
    return start.toISOString();
  }
  if (dateRange === "this_week") {
    start.setUTCDate(start.getUTCDate() - 7);
    start.setUTCHours(0, 0, 0, 0);
    return start.toISOString();
  }
  if (dateRange === "this_month") {
    start.setUTCDate(start.getUTCDate() - 30);
    start.setUTCHours(0, 0, 0, 0);
    return start.toISOString();
  }
  return null;
}
