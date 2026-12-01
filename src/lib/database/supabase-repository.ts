import type { SupabaseClient } from "@supabase/supabase-js";
import {
  resolveDateRangeStart,
  type AuditLogFilter,
  type CreateWorkflowInput,
  type CreateWorkflowStepInput,
  type OpsRepository,
  type TransactionQueryFilter,
} from "@/lib/database/repository";
import type {
  ApprovalPreviewPayload,
  ApprovalRecord,
  ApprovalStatus,
  AuditLogRecord,
  AuditOutcome,
  Profile,
  Transaction,
  TransactionStatus,
  UserRole,
  WorkflowRecord,
  WorkflowStatus,
  WorkflowStepRecord,
} from "@/types/opspilot";

export class SupabaseRepository implements OpsRepository {
  constructor(private readonly client: SupabaseClient) {}

  async listTransactions(filter: TransactionQueryFilter) {
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(1000, Math.max(1, filter.limit ?? 250));
    const offset = (page - 1) * limit;

    let query = this.client
      .from("transactions")
      .select("*", { count: "exact" })
      .order("created_at", { ascending: false });

    if (filter.status) {
      query = query.eq("status", filter.status);
    }
    if (filter.payment_method) {
      query = query.eq("payment_method", filter.payment_method);
    }
    if (filter.failure_reason) {
      query = query.eq("failure_reason", filter.failure_reason);
    }
    if (typeof filter.min_amount === "number") {
      query = query.gte("amount", filter.min_amount);
    }
    if (typeof filter.max_amount === "number") {
      query = query.lte("amount", filter.max_amount);
    }
    const startIso = resolveDateRangeStart(filter.date_range);
    if (startIso) {
      query = query.gte("created_at", startIso);
    }
    if (filter.search) {
      const q = filter.search.trim();
      if (q) {
        query = query.or(
          `transaction_reference.ilike.%${q}%,customer_reference.ilike.%${q}%,failure_reason.ilike.%${q}%`
        );
      }
    }

    const { data, count, error } = await query.range(
      offset,
      offset + limit - 1
    );
    if (error) throw new Error(error.message);

    return {
      transactions: (data ?? []).map((row) => ({
        ...row,
        amount: Number(row.amount),
      })) as Transaction[],
      total: count ?? 0,
    };
  }

  async getTransactionsByIds(ids: string[]): Promise<Transaction[]> {
    if (ids.length === 0) return [];
    const { data, error } = await this.client
      .from("transactions")
      .select("*")
      .in("id", ids);
    if (error) throw new Error(error.message);
    return (data ?? []).map((row) => ({
      ...row,
      amount: Number(row.amount),
    })) as Transaction[];
  }

  async updateTransactionAfterRetry(
    id: string,
    patch: {
      status: TransactionStatus;
      failure_reason: string | null;
      retry_count: number;
      last_retry_at: string;
    }
  ): Promise<Transaction> {
    const { data, error } = await this.client
      .from("transactions")
      .update(patch)
      .eq("id", id)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return { ...data, amount: Number(data.amount) } as Transaction;
  }

  async createWorkflow(input: CreateWorkflowInput): Promise<WorkflowRecord> {
    const { data, error } = await this.client
      .from("workflows")
      .insert(input)
      .select("*, profiles(full_name, email, role)")
      .single();
    if (error) throw new Error(error.message);
    return data as WorkflowRecord;
  }

  async getWorkflowById(id: string): Promise<WorkflowRecord | null> {
    const { data, error } = await this.client
      .from("workflows")
      .select("*, profiles(full_name, email, role)")
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as WorkflowRecord | null) ?? null;
  }

  async listWorkflows(options?: {
    userId?: string;
    status?: WorkflowStatus;
    limit?: number;
  }): Promise<WorkflowRecord[]> {
    let query = this.client
      .from("workflows")
      .select("*, profiles(full_name, email, role)")
      .order("created_at", { ascending: false })
      .limit(options?.limit ?? 50);

    if (options?.userId) {
      query = query.eq("user_id", options.userId);
    }
    if (options?.status) {
      query = query.eq("status", options.status);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as WorkflowRecord[];
  }

  async updateWorkflow(
    id: string,
    patch: Partial<
      Pick<WorkflowRecord, "status" | "result_summary" | "completed_at">
    >
  ): Promise<WorkflowRecord> {
    const { data, error } = await this.client
      .from("workflows")
      .update(patch)
      .eq("id", id)
      .select("*, profiles(full_name, email, role)")
      .single();
    if (error) throw new Error(error.message);
    return data as WorkflowRecord;
  }

  async createWorkflowSteps(
    steps: CreateWorkflowStepInput[]
  ): Promise<WorkflowStepRecord[]> {
    if (steps.length === 0) return [];
    const { data, error } = await this.client
      .from("workflow_steps")
      .insert(steps)
      .select("*")
      .order("step_order", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as WorkflowStepRecord[];
  }

  async getWorkflowSteps(workflowId: string): Promise<WorkflowStepRecord[]> {
    const { data, error } = await this.client
      .from("workflow_steps")
      .select("*")
      .eq("workflow_id", workflowId)
      .order("step_order", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as WorkflowStepRecord[];
  }

  async updateWorkflowStep(
    stepId: string,
    patch: Partial<
      Pick<
        WorkflowStepRecord,
        "status" | "output" | "error_message" | "started_at" | "completed_at"
      >
    >
  ): Promise<WorkflowStepRecord> {
    const { data, error } = await this.client
      .from("workflow_steps")
      .update(patch)
      .eq("id", stepId)
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as WorkflowStepRecord;
  }

  async createApproval(input: {
    workflow_id: string;
    requested_by: string;
    preview_payload: ApprovalPreviewPayload;
  }): Promise<ApprovalRecord> {
    const { data, error } = await this.client
      .from("approvals")
      .insert({
        workflow_id: input.workflow_id,
        requested_by: input.requested_by,
        status: "pending",
        preview_payload: input.preview_payload,
      })
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as ApprovalRecord;
  }

  async getApprovalById(id: string): Promise<ApprovalRecord | null> {
    const { data, error } = await this.client
      .from("approvals")
      .select(
        "*, requester:profiles!approvals_requested_by_fkey(full_name, email, role), approver:profiles!approvals_approved_by_fkey(full_name, email, role), workflow:workflows(id, original_instruction, intent, status)"
      )
      .eq("id", id)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as ApprovalRecord | null) ?? null;
  }

  async getApprovalByWorkflowId(
    workflowId: string
  ): Promise<ApprovalRecord | null> {
    const { data, error } = await this.client
      .from("approvals")
      .select(
        "*, requester:profiles!approvals_requested_by_fkey(full_name, email, role), approver:profiles!approvals_approved_by_fkey(full_name, email, role)"
      )
      .eq("workflow_id", workflowId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return (data as ApprovalRecord | null) ?? null;
  }

  async listApprovals(options?: {
    requestedBy?: string;
    status?: ApprovalStatus;
  }): Promise<ApprovalRecord[]> {
    let query = this.client
      .from("approvals")
      .select(
        "*, requester:profiles!approvals_requested_by_fkey(full_name, email, role), approver:profiles!approvals_approved_by_fkey(full_name, email, role), workflow:workflows(id, original_instruction, intent, status)"
      )
      .order("created_at", { ascending: false });

    if (options?.requestedBy) {
      query = query.eq("requested_by", options.requestedBy);
    }
    if (options?.status) {
      query = query.eq("status", options.status);
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as ApprovalRecord[];
  }

  async decideApproval(
    id: string,
    patch: {
      approved_by: string;
      status: "approved" | "rejected";
      decision_reason: string | null;
      decided_at: string;
    }
  ): Promise<ApprovalRecord> {
    const { data, error } = await this.client
      .from("approvals")
      .update(patch)
      .eq("id", id)
      .eq("status", "pending")
      .select("*")
      .single();
    if (error) throw new Error(error.message);
    return data as ApprovalRecord;
  }

  async createAuditLog(input: {
    user_id: string;
    workflow_id: string | null;
    action: string;
    resource_type: string;
    resource_id: string;
    outcome: AuditOutcome;
    metadata: Record<string, unknown>;
  }): Promise<AuditLogRecord> {
    const { data, error } = await this.client
      .from("audit_logs")
      .insert(input)
      .select("*, profile:profiles(full_name, email, role)")
      .single();
    if (error) throw new Error(error.message);
    return data as AuditLogRecord;
  }

  async listAuditLogs(filter: AuditLogFilter): Promise<AuditLogRecord[]> {
    let query = this.client
      .from("audit_logs")
      .select("*, profile:profiles(full_name, email, role)")
      .order("created_at", { ascending: false })
      .limit(filter.limit ?? 100);

    if (filter.userId) query = query.eq("user_id", filter.userId);
    if (filter.action) query = query.ilike("action", `%${filter.action}%`);
    if (filter.outcome) query = query.eq("outcome", filter.outcome);
    if (filter.workflowId) query = query.eq("workflow_id", filter.workflowId);
    if (filter.from) query = query.gte("created_at", filter.from);
    if (filter.to) query = query.lte("created_at", filter.to);
    if (filter.search) {
      query = query.or(
        `action.ilike.%${filter.search}%,resource_type.ilike.%${filter.search}%,resource_id.ilike.%${filter.search}%`
      );
    }

    const { data, error } = await query;
    if (error) throw new Error(error.message);
    return (data ?? []) as AuditLogRecord[];
  }

  async claimIdempotencyKey(
    key: string,
    workflowId: string,
    userId: string
  ): Promise<{
    claimed: boolean;
    existingPayload: Record<string, unknown> | null;
  }> {
    const { error } = await this.client.from("idempotency_keys").insert({
      key,
      workflow_id: workflowId,
      user_id: userId,
    });

    if (!error) {
      return { claimed: true, existingPayload: null };
    }

    if (error.code === "23505") {
      const { data: existing } = await this.client
        .from("idempotency_keys")
        .select("response_payload")
        .eq("key", key)
        .maybeSingle();
      return {
        claimed: false,
        existingPayload:
          (existing?.response_payload as Record<string, unknown> | null) ?? null,
      };
    }

    throw new Error(error.message);
  }

  async saveIdempotencyResponse(
    key: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    const { error } = await this.client
      .from("idempotency_keys")
      .update({ response_payload: payload })
      .eq("key", key);
    if (error) throw new Error(error.message);
  }

  async listProfiles(): Promise<Profile[]> {
    const { data, error } = await this.client
      .from("profiles")
      .select("id, full_name, email, role, created_at")
      .order("created_at", { ascending: true });
    if (error) throw new Error(error.message);
    return (data ?? []) as Profile[];
  }

  async updateProfileRole(userId: string, role: UserRole): Promise<Profile> {
    const { data, error } = await this.client
      .from("profiles")
      .update({ role })
      .eq("id", userId)
      .select("id, full_name, email, role, created_at")
      .single();
    if (error) throw new Error(error.message);
    return data as Profile;
  }
}
