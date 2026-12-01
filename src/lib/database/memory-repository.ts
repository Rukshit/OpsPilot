import crypto from "node:crypto";
import {
  resolveDateRangeStart,
  type AuditLogFilter,
  type CreateWorkflowInput,
  type CreateWorkflowStepInput,
  type OpsRepository,
  type TransactionQueryFilter,
} from "@/lib/database/repository";
import { generateSyntheticTransactions } from "../../../scripts/seed-data";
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

export class MemoryRepository implements OpsRepository {
  public profiles: Profile[] = [];
  public transactions: Transaction[] = [];
  public workflows: WorkflowRecord[] = [];
  public steps: WorkflowStepRecord[] = [];
  public approvals: ApprovalRecord[] = [];
  public auditLogs: AuditLogRecord[] = [];
  public idempotencyKeys = new Map<
    string,
    { workflowId: string; userId: string; payload: Record<string, unknown> | null }
  >();

  constructor(seedTransactions = true) {
    this.profiles = [
      {
        id: "11111111-1111-4111-8111-111111111111",
        full_name: "Aarav Mehta",
        email: "admin@opspilot.demo",
        role: "admin",
        created_at: new Date().toISOString(),
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        full_name: "Priya Nair",
        email: "analyst@opspilot.demo",
        role: "analyst",
        created_at: new Date().toISOString(),
      },
      {
        id: "33333333-3333-4333-8333-333333333333",
        full_name: "Rohan Kulkarni",
        email: "operator@opspilot.demo",
        role: "operator",
        created_at: new Date().toISOString(),
      },
    ];

    if (seedTransactions) {
      this.transactions = generateSyntheticTransactions(240).map((t) => ({
        id: crypto.randomUUID(),
        ...t,
      }));
    }
  }

  async listTransactions(filter: TransactionQueryFilter) {
    const startIso = resolveDateRangeStart(filter.date_range);
    let rows = [...this.transactions];

    if (filter.status) rows = rows.filter((r) => r.status === filter.status);
    if (filter.payment_method) {
      rows = rows.filter((r) => r.payment_method === filter.payment_method);
    }
    if (filter.failure_reason) {
      rows = rows.filter((r) => r.failure_reason === filter.failure_reason);
    }
    if (typeof filter.min_amount === "number") {
      rows = rows.filter((r) => r.amount >= filter.min_amount!);
    }
    if (typeof filter.max_amount === "number") {
      rows = rows.filter((r) => r.amount <= filter.max_amount!);
    }
    if (startIso) {
      rows = rows.filter((r) => r.created_at >= startIso);
    }
    if (filter.search) {
      const q = filter.search.toLowerCase();
      rows = rows.filter(
        (r) =>
          r.transaction_reference.toLowerCase().includes(q) ||
          r.customer_reference.toLowerCase().includes(q) ||
          (r.failure_reason ?? "").toLowerCase().includes(q)
      );
    }

    rows.sort((a, b) => b.created_at.localeCompare(a.created_at));
    const page = Math.max(1, filter.page ?? 1);
    const limit = Math.min(1000, Math.max(1, filter.limit ?? 250));
    const offset = (page - 1) * limit;

    return {
      transactions: rows.slice(offset, offset + limit),
      total: rows.length,
    };
  }

  async getTransactionsByIds(ids: string[]): Promise<Transaction[]> {
    const idSet = new Set(ids);
    return this.transactions.filter((t) => idSet.has(t.id));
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
    const idx = this.transactions.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error(`Transaction ${id} not found`);
    const updated: Transaction = {
      ...this.transactions[idx],
      ...patch,
      updated_at: new Date().toISOString(),
    };
    this.transactions[idx] = updated;
    return updated;
  }

  async createWorkflow(input: CreateWorkflowInput): Promise<WorkflowRecord> {
    const profile = this.profiles.find((p) => p.id === input.user_id);
    const wf: WorkflowRecord = {
      id: crypto.randomUUID(),
      ...input,
      result_summary: null,
      created_at: new Date().toISOString(),
      completed_at: null,
      profiles: profile
        ? {
            full_name: profile.full_name,
            email: profile.email,
            role: profile.role,
          }
        : undefined,
    };
    this.workflows.unshift(wf);
    return wf;
  }

  async getWorkflowById(id: string): Promise<WorkflowRecord | null> {
    return this.workflows.find((w) => w.id === id) ?? null;
  }

  async listWorkflows(options?: {
    userId?: string;
    status?: WorkflowStatus;
    limit?: number;
  }): Promise<WorkflowRecord[]> {
    let rows = [...this.workflows];
    if (options?.userId) rows = rows.filter((w) => w.user_id === options.userId);
    if (options?.status) rows = rows.filter((w) => w.status === options.status);
    return rows.slice(0, options?.limit ?? 50);
  }

  async updateWorkflow(
    id: string,
    patch: Partial<
      Pick<WorkflowRecord, "status" | "result_summary" | "completed_at">
    >
  ): Promise<WorkflowRecord> {
    const idx = this.workflows.findIndex((w) => w.id === id);
    if (idx === -1) throw new Error(`Workflow ${id} not found`);
    this.workflows[idx] = { ...this.workflows[idx], ...patch };
    return this.workflows[idx];
  }

  async createWorkflowSteps(
    steps: CreateWorkflowStepInput[]
  ): Promise<WorkflowStepRecord[]> {
    const created: WorkflowStepRecord[] = steps.map((s) => ({
      id: crypto.randomUUID(),
      ...s,
      output: null,
      error_message: null,
      started_at: null,
      completed_at: null,
    }));
    this.steps.push(...created);
    return created.sort((a, b) => a.step_order - b.step_order);
  }

  async getWorkflowSteps(workflowId: string): Promise<WorkflowStepRecord[]> {
    return this.steps
      .filter((s) => s.workflow_id === workflowId)
      .sort((a, b) => a.step_order - b.step_order);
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
    const idx = this.steps.findIndex((s) => s.id === stepId);
    if (idx === -1) throw new Error(`Step ${stepId} not found`);
    this.steps[idx] = { ...this.steps[idx], ...patch };
    return this.steps[idx];
  }

  async createApproval(input: {
    workflow_id: string;
    requested_by: string;
    preview_payload: ApprovalPreviewPayload;
  }): Promise<ApprovalRecord> {
    const requester = this.profiles.find((p) => p.id === input.requested_by);
    const workflow = this.workflows.find((w) => w.id === input.workflow_id);
    const approval: ApprovalRecord = {
      id: crypto.randomUUID(),
      workflow_id: input.workflow_id,
      requested_by: input.requested_by,
      approved_by: null,
      status: "pending",
      decision_reason: null,
      preview_payload: input.preview_payload,
      created_at: new Date().toISOString(),
      decided_at: null,
      requester: requester
        ? {
            full_name: requester.full_name,
            email: requester.email,
            role: requester.role,
          }
        : undefined,
      workflow: workflow
        ? {
            id: workflow.id,
            original_instruction: workflow.original_instruction,
            intent: workflow.intent,
            status: workflow.status,
          }
        : undefined,
    };
    this.approvals.unshift(approval);
    return approval;
  }

  async getApprovalById(id: string): Promise<ApprovalRecord | null> {
    return this.approvals.find((a) => a.id === id) ?? null;
  }

  async getApprovalByWorkflowId(
    workflowId: string
  ): Promise<ApprovalRecord | null> {
    return this.approvals.find((a) => a.workflow_id === workflowId) ?? null;
  }

  async listApprovals(options?: {
    requestedBy?: string;
    status?: ApprovalStatus;
  }): Promise<ApprovalRecord[]> {
    let rows = [...this.approvals];
    if (options?.requestedBy) {
      rows = rows.filter((a) => a.requested_by === options.requestedBy);
    }
    if (options?.status) rows = rows.filter((a) => a.status === options.status);
    return rows;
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
    const idx = this.approvals.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error(`Approval ${id} not found`);
    const current = this.approvals[idx];
    if (current.status !== "pending") {
      throw new Error("Approval has already been decided");
    }
    if (patch.approved_by === current.requested_by) {
      throw new Error("Separation of duties violation: cannot self-approve");
    }
    const approver = this.profiles.find((p) => p.id === patch.approved_by);
    this.approvals[idx] = {
      ...current,
      ...patch,
      approver: approver
        ? {
            full_name: approver.full_name,
            email: approver.email,
            role: approver.role,
          }
        : undefined,
    };
    return this.approvals[idx];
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
    const profile = this.profiles.find((p) => p.id === input.user_id);
    const log: AuditLogRecord = {
      id: crypto.randomUUID(),
      ...input,
      created_at: new Date().toISOString(),
      profile: profile
        ? {
            full_name: profile.full_name,
            email: profile.email,
            role: profile.role,
          }
        : undefined,
    };
    this.auditLogs.unshift(log);
    return log;
  }

  async listAuditLogs(filter: AuditLogFilter): Promise<AuditLogRecord[]> {
    let rows = [...this.auditLogs];
    if (filter.userId) rows = rows.filter((l) => l.user_id === filter.userId);
    if (filter.action) {
      const a = filter.action.toLowerCase();
      rows = rows.filter((l) => l.action.toLowerCase().includes(a));
    }
    if (filter.outcome) rows = rows.filter((l) => l.outcome === filter.outcome);
    if (filter.workflowId) {
      rows = rows.filter((l) => l.workflow_id === filter.workflowId);
    }
    if (filter.from) rows = rows.filter((l) => l.created_at >= filter.from!);
    if (filter.to) rows = rows.filter((l) => l.created_at <= filter.to!);
    if (filter.search) {
      const q = filter.search.toLowerCase();
      rows = rows.filter(
        (l) =>
          l.action.toLowerCase().includes(q) ||
          l.resource_type.toLowerCase().includes(q) ||
          l.resource_id.toLowerCase().includes(q)
      );
    }
    return rows.slice(0, filter.limit ?? 100);
  }

  async claimIdempotencyKey(
    key: string,
    workflowId: string,
    userId: string
  ): Promise<{
    claimed: boolean;
    existingPayload: Record<string, unknown> | null;
  }> {
    const existing = this.idempotencyKeys.get(key);
    if (existing) {
      return { claimed: false, existingPayload: existing.payload };
    }
    this.idempotencyKeys.set(key, { workflowId, userId, payload: null });
    return { claimed: true, existingPayload: null };
  }

  async saveIdempotencyResponse(
    key: string,
    payload: Record<string, unknown>
  ): Promise<void> {
    const existing = this.idempotencyKeys.get(key);
    if (existing) {
      existing.payload = payload;
    }
  }

  async listProfiles(): Promise<Profile[]> {
    return [...this.profiles];
  }

  async updateProfileRole(userId: string, role: UserRole): Promise<Profile> {
    const idx = this.profiles.findIndex((p) => p.id === userId);
    if (idx === -1) throw new Error(`Profile ${userId} not found`);
    this.profiles[idx] = { ...this.profiles[idx], role };
    return this.profiles[idx];
  }
}
