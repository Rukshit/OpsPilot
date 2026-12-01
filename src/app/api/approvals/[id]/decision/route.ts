import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/api/context";
import { canApproveWorkflow } from "@/lib/rbac/permissions";
import { executeWorkflowById } from "@/lib/engine/executor";
import { recordAuditEvent } from "@/lib/engine/audit";

const DecisionSchema = z.object({
  decision: z.enum(["approved", "rejected"]),
  reason: z.string().max(400).optional(),
  idempotencyKey: z.string().min(4).max(160).optional(),
});

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;
  const { ctx } = session;
  const { id } = await context.params;

  const body = await request.json().catch(() => null);
  const parsed = DecisionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid approval decision payload", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  try {
    const approval = await ctx.repo.getApprovalById(id);
    if (!approval) {
      return NextResponse.json({ error: "Approval request not found" }, { status: 404 });
    }
    if (approval.status !== "pending") {
      return NextResponse.json(
        { error: `Approval is already '${approval.status}'` },
        { status: 409 }
      );
    }

    const authCheck = canApproveWorkflow(
      ctx.profile.role,
      ctx.userId,
      approval.requested_by,
      approval.preview_payload?.requires_separate_approver ?? true
    );

    if (!authCheck.allowed) {
      await recordAuditEvent(ctx.repo, {
        userId: ctx.userId,
        workflowId: approval.workflow_id,
        action: "approval_decision_denied",
        resourceType: "approval",
        resourceId: id,
        outcome: "denied",
        metadata: {
          reason: authCheck.reason,
          actorRole: ctx.profile.role,
          requestedBy: approval.requested_by,
        },
      });
      return NextResponse.json({ error: authCheck.reason }, { status: 403 });
    }

    const decidedAt = new Date().toISOString();
    const updatedApproval = await ctx.repo.decideApproval(id, {
      approved_by: ctx.userId,
      status: parsed.data.decision,
      decision_reason: parsed.data.reason?.trim() || null,
      decided_at: decidedAt,
    });

    if (parsed.data.decision === "rejected") {
      await ctx.repo.updateWorkflow(approval.workflow_id, {
        status: "cancelled",
        completed_at: decidedAt,
        result_summary: {
          rejected: true,
          rejectedBy: ctx.profile.email,
          decisionReason: parsed.data.reason ?? "Rejected by reviewer",
        },
      });
      const steps = await ctx.repo.getWorkflowSteps(approval.workflow_id);
      for (const s of steps) {
        await ctx.repo.updateWorkflowStep(s.id, {
          status: "cancelled",
          error_message:
            s.node_type === "approval"
              ? `Rejected: ${parsed.data.reason ?? "No reason provided"}`
              : "Cancelled after approval rejection",
        });
      }

      await recordAuditEvent(ctx.repo, {
        userId: ctx.userId,
        workflowId: approval.workflow_id,
        action: "approval_rejected",
        resourceType: "approval",
        resourceId: id,
        outcome: "denied",
        metadata: { reason: parsed.data.reason ?? null },
      });

      return NextResponse.json({
        data: { approval: updatedApproval, executed: false },
      });
    }

    await recordAuditEvent(ctx.repo, {
      userId: ctx.userId,
      workflowId: approval.workflow_id,
      action: "approval_granted",
      resourceType: "approval",
      resourceId: id,
      outcome: "success",
      metadata: {
        reason: parsed.data.reason ?? null,
        affectedCount: approval.preview_payload?.affected_count,
      },
    });

    const executionResult = await executeWorkflowById({
      repo: ctx.repo,
      workflowId: approval.workflow_id,
      actorUserId: ctx.userId,
      actorRole: ctx.profile.role,
      idempotencyKey:
        parsed.data.idempotencyKey ?? `approval-exec-${id}`,
    });

    return NextResponse.json({
      data: {
        approval: updatedApproval,
        executed: true,
        executionResult,
      },
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to process approval decision",
      },
      { status: 500 }
    );
  }
}
