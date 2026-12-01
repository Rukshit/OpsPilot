import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { requireApiSession } from "@/lib/api/context";
import { generateWorkflowPlan } from "@/lib/ai/gemini-planner";
import {
  ACTION_DESCRIPTIONS,
  mapActionToNodeType,
} from "@/lib/ai/plan-schema";
import { validatePlanPermissions } from "@/lib/rbac/permissions";
import { isTransactionRetryEligible } from "@/lib/actions/retry-rules";
import { recordAuditEvent } from "@/lib/engine/audit";
import type { CreateWorkflowStepInput } from "@/lib/database/repository";
import type { ApprovalPreviewPayload } from "@/types/opspilot";

const PlanRequestSchema = z.object({
  instruction: z.string().trim().min(1).max(1000),
});

export async function POST(request: NextRequest) {
  const session = await requireApiSession();
  if (!session.ok) return session.response;
  const { ctx } = session;

  const body = await request.json().catch(() => null);
  const parsed = PlanRequestSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Instruction text is required", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { instruction } = parsed.data;

  try {
    const generated = await generateWorkflowPlan(instruction);
    const { plan, aiSource, modelUsed, fallbackReason } = generated;

    if (plan.status === "clarification_needed") {
      await recordAuditEvent(ctx.repo, {
        userId: ctx.userId,
        action: "ai_plan_clarification",
        resourceType: "ai_planner",
        resourceId: "instruction",
        outcome: "pending",
        metadata: { instruction, aiSource, modelUsed, plan },
      });

      return NextResponse.json({
        status: "clarification_needed",
        aiSource,
        modelUsed,
        fallbackReason,
        clarificationQuestion: plan.clarification_question,
        missingParameters: plan.missing_parameters,
        explanation: plan.explanation,
      });
    }

    if (plan.status === "unsupported") {
      await recordAuditEvent(ctx.repo, {
        userId: ctx.userId,
        action: "ai_plan_unsupported",
        resourceType: "ai_planner",
        resourceId: "instruction",
        outcome: "denied",
        metadata: { instruction, aiSource, modelUsed, plan },
      });

      return NextResponse.json({
        status: "unsupported",
        aiSource,
        modelUsed,
        fallbackReason,
        unsupportedReason: plan.unsupported_reason,
        supportedActions: plan.supported_actions,
        explanation: plan.explanation,
      });
    }

    // Server-side RBAC validation for every planned action
    const plannedActionNames = plan.actions.map((a) => a.action);
    const permCheck = validatePlanPermissions(
      ctx.profile.role,
      plannedActionNames
    );

    if (!permCheck.allowed) {
      await recordAuditEvent(ctx.repo, {
        userId: ctx.userId,
        action: "ai_plan_permission_denied",
        resourceType: "workflow",
        resourceId: "blocked",
        outcome: "denied",
        metadata: {
          instruction,
          intent: plan.intent,
          role: ctx.profile.role,
          deniedActions: permCheck.deniedActions,
        },
      });

      return NextResponse.json(
        {
          error: `Role '${ctx.profile.role}' is not permitted to perform: ${permCheck.deniedActions.join(", ")}`,
          code: "FORBIDDEN_ACTION",
          deniedActions: permCheck.deniedActions,
        },
        { status: 403 }
      );
    }

    const initialStatus = plan.requires_approval
      ? "waiting_for_approval"
      : "pending";

    const workflow = await ctx.repo.createWorkflow({
      user_id: ctx.userId,
      original_instruction: instruction,
      intent: plan.intent,
      status: initialStatus,
      ai_source: aiSource,
      execution_plan: {
        intent: plan.intent,
        parameters: plan.parameters,
        actions: plan.actions,
        requires_approval: plan.requires_approval,
        explanation: plan.explanation,
      },
    });

    // Build persisted step rows (injecting explicit Approval Gate node before execute if requires_approval)
    const stepInputs: CreateWorkflowStepInput[] = [];
    let order = 1;
    let approvalInjected = false;

    for (const actionStep of plan.actions) {
      if (
        plan.requires_approval &&
        !approvalInjected &&
        actionStep.action === "retry_eligible_transactions"
      ) {
        stepInputs.push({
          workflow_id: workflow.id,
          step_order: order++,
          node_type: "approval",
          step_name: "Approval Gate",
          action_name: "request_approval",
          parameters: {
            description:
              "Explicit Admin approval required before simulated retries",
            requires_separate_approver: true,
          },
          status: "waiting_for_approval",
        });
        approvalInjected = true;
      }

      stepInputs.push({
        workflow_id: workflow.id,
        step_order: order++,
        node_type: mapActionToNodeType(actionStep.action),
        step_name: actionStep.action.replace(/_/g, " "),
        action_name: actionStep.action,
        parameters: {
          ...actionStep.parameters,
          description:
            actionStep.description ?? ACTION_DESCRIPTIONS[actionStep.action],
        },
        status: "pending",
      });
    }

    const steps = await ctx.repo.createWorkflowSteps(stepInputs);

    let approval = null;
    let approvalPreview: ApprovalPreviewPayload | null = null;

    if (plan.requires_approval) {
      const { transactions: failedTxns } = await ctx.repo.listTransactions({
        status: "failed",
        limit: 1000,
      });
      const eligible = failedTxns.filter(
        (tx) => isTransactionRetryEligible(tx).eligible
      );
      const totalAmount = eligible.reduce((sum, t) => sum + Number(t.amount), 0);

      approvalPreview = {
        operation: "retry_eligible_transactions",
        affected_count: eligible.length,
        total_amount: Number(totalAmount.toFixed(2)),
        currency: "INR",
        eligibility_summary:
          "Failed transactions with transient errors (BANK_TIMEOUT, GATEWAY_ERROR, NETWORK_FAILURE) and retry_count < 3",
        requester_role: ctx.profile.role,
        requester_email: ctx.profile.email,
        eligible_transaction_refs: eligible
          .slice(0, 25)
          .map((t) => t.transaction_reference),
        requires_separate_approver: true,
      };

      approval = await ctx.repo.createApproval({
        workflow_id: workflow.id,
        requested_by: ctx.userId,
        preview_payload: approvalPreview,
      });
    }

    await recordAuditEvent(ctx.repo, {
      userId: ctx.userId,
      workflowId: workflow.id,
      action: "workflow_planned",
      resourceType: "workflow",
      resourceId: workflow.id,
      outcome: plan.requires_approval ? "pending" : "success",
      metadata: {
        instruction,
        intent: plan.intent,
        aiSource,
        fallbackReason,
        requiresApproval: plan.requires_approval,
        actions: plannedActionNames,
        approvalPreview,
      },
    });

    return NextResponse.json({
      status: "planned",
      aiSource,
      modelUsed,
      fallbackReason,
      workflow,
      steps,
      approval,
      approvalPreview,
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate workflow plan",
      },
      { status: 500 }
    );
  }
}
