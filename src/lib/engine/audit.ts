import type { OpsRepository } from "@/lib/database/repository";
import type { AuditOutcome } from "@/types/opspilot";

export async function recordAuditEvent(
  repo: OpsRepository,
  params: {
    userId: string;
    workflowId?: string | null;
    action: string;
    resourceType: string;
    resourceId: string;
    outcome: AuditOutcome;
    metadata?: Record<string, unknown>;
  }
) {
  return repo.createAuditLog({
    user_id: params.userId,
    workflow_id: params.workflowId ?? null,
    action: params.action,
    resource_type: params.resourceType,
    resource_id: params.resourceId,
    outcome: params.outcome,
    metadata: params.metadata ?? {},
  });
}
