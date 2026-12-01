import {
  ACTION_REGISTRY,
  assertActionRegisteredAndAuthorized,
  type ExecutionContext,
} from "@/lib/actions/registry";
import type { OpsRepository } from "@/lib/database/repository";
import { recordAuditEvent } from "@/lib/engine/audit";
import { verifyExecutionState } from "@/lib/engine/verifier";
import { validatePlanPermissions } from "@/lib/rbac/permissions";
import type {
  ActionName,
  UserRole,
  WorkflowRecord,
  WorkflowStepRecord,
} from "@/types/opspilot";

export interface ExecuteWorkflowResult {
  workflow: WorkflowRecord;
  steps: WorkflowStepRecord[];
  resultSummary: Record<string, unknown>;
  idempotentReplay?: boolean;
}

const SAFE_RETRYABLE_ACTIONS = new Set<string>([
  "fetch_transactions",
  "filter_transactions",
  "analyze_failure_reasons",
  "calculate_failure_percentage",
  "calculate_transaction_statistics",
  "generate_report",
  "verify_transaction_status",
  "export_report",
]);

export async function executeWorkflowById(params: {
  repo: OpsRepository;
  workflowId: string;
  actorUserId: string;
  actorRole: UserRole;
  idempotencyKey?: string;
  simulateStepFailureAction?: string;
}): Promise<ExecuteWorkflowResult> {
  const {
    repo,
    workflowId,
    actorUserId,
    actorRole,
    idempotencyKey,
    simulateStepFailureAction,
  } = params;

  const workflow = await repo.getWorkflowById(workflowId);
  if (!workflow) {
    throw new Error("Workflow not found.");
  }

  if (workflow.user_id !== actorUserId && actorRole !== "admin") {
    await recordAuditEvent(repo, {
      userId: actorUserId,
      workflowId,
      action: "workflow_execute_denied",
      resourceType: "workflow",
      resourceId: workflowId,
      outcome: "denied",
      metadata: { reason: "Not owner or admin", actorRole },
    });
    throw new Error("Forbidden: you do not have access to execute this workflow.");
  }

  // Idempotency guard for state-changing or repeated executions
  const effectiveKey =
    idempotencyKey ??
    (workflow.execution_plan.requires_approval
      ? `wf-exec-${workflowId}`
      : undefined);

  if (effectiveKey) {
    const claim = await repo.claimIdempotencyKey(
      effectiveKey,
      workflowId,
      actorUserId
    );
    if (!claim.claimed) {
      const steps = await repo.getWorkflowSteps(workflowId);
      const latestWf = (await repo.getWorkflowById(workflowId)) ?? workflow;
      if (claim.existingPayload) {
        return {
          workflow: latestWf,
          steps,
          resultSummary: claim.existingPayload,
          idempotentReplay: true,
        };
      }
      throw new Error(
        "Duplicate execution prevented: idempotency key is already active or completed."
      );
    }
  }

  // Re-validate every planned action against actor role (or original requester + approver when approved)
  const steps = await repo.getWorkflowSteps(workflowId);
  const actionSteps = steps.filter((s) => s.node_type !== "approval");
  const actionNames = actionSteps.map((s) => s.action_name as ActionName);

  const permCheck = validatePlanPermissions(actorRole, actionNames);
  if (!permCheck.allowed) {
    await recordAuditEvent(repo, {
      userId: actorUserId,
      workflowId,
      action: "workflow_execute_denied",
      resourceType: "workflow",
      resourceId: workflowId,
      outcome: "denied",
      metadata: {
        actorRole,
        deniedActions: permCheck.deniedActions,
      },
    });
    throw new Error(
      `Role '${actorRole}' is not authorized to run: ${permCheck.deniedActions.join(", ")}`
    );
  }

  // Enforce approval gate when required
  let approvalGranted = !workflow.execution_plan.requires_approval;
  if (workflow.execution_plan.requires_approval) {
    const approval = await repo.getApprovalByWorkflowId(workflowId);
    if (!approval || approval.status !== "approved") {
      await recordAuditEvent(repo, {
        userId: actorUserId,
        workflowId,
        action: "workflow_execute_blocked_approval",
        resourceType: "workflow",
        resourceId: workflowId,
        outcome: "denied",
        metadata: { approvalStatus: approval?.status ?? "missing" },
      });
      throw new Error(
        `Approval required before executing workflow (current approval status: ${approval?.status ?? "pending"}).`
      );
    }
    approvalGranted = true;

    // Mark approval node completed
    for (const s of steps) {
      if (s.node_type === "approval" && s.status !== "completed") {
        const now = new Date().toISOString();
        await repo.updateWorkflowStep(s.id, {
          status: "completed",
          started_at: s.started_at ?? approval.created_at,
          completed_at: approval.decided_at ?? now,
          output: {
            approvedBy: approval.approved_by,
            decisionReason: approval.decision_reason,
          },
        });
      }
    }
  }

  if (workflow.status === "completed") {
    return {
      workflow,
      steps,
      resultSummary: workflow.result_summary ?? {},
      idempotentReplay: true,
    };
  }

  await repo.updateWorkflow(workflowId, { status: "running" });

  const ctx: ExecutionContext = {
    repo,
    userId: actorUserId,
    role: actorRole,
    workflowId,
    approvalGranted,
    dateRange:
      (workflow.execution_plan.parameters?.date_range as
        | "today"
        | "this_week"
        | "this_month"
        | "all"
        | undefined) ?? "all",
    allRangeTransactions: [],
    workingTransactions: [],
  };

  const completedSteps: string[] = [];
  let failedStep: WorkflowStepRecord | null = null;
  let failureError: string | null = null;

  for (const step of steps) {
    if (step.node_type === "approval") continue;
    if (step.status === "completed" && SAFE_RETRYABLE_ACTIONS.has(step.action_name)) {
      // Replay safe read/compute steps cleanly if resuming, or run fresh
    }

    const startedAt = new Date().toISOString();

    try {
      assertActionRegisteredAndAuthorized(step.action_name, actorRole);

      if (
        simulateStepFailureAction &&
        step.action_name === simulateStepFailureAction
      ) {
        throw new Error(
          `Simulated step failure during '${step.action_name}' for recovery verification.`
        );
      }

      const handler = ACTION_REGISTRY[step.action_name];
      const output = await handler(ctx, step.parameters ?? {});
      const completedAt = new Date().toISOString();

      completedSteps.push(step.action_name);

      await Promise.all([
        repo.updateWorkflowStep(step.id, {
          status: "completed",
          output,
          error_message: null,
          started_at: startedAt,
          completed_at: completedAt,
        }),
        recordAuditEvent(repo, {
          userId: actorUserId,
          workflowId,
          action: `step:${step.action_name}`,
          resourceType: "workflow_step",
          resourceId: step.id,
          outcome: "success",
          metadata: { output },
        }),
      ]);
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : "Workflow step execution failed";
      const completedAt = new Date().toISOString();

      const [updatedFailed] = await Promise.all([
        repo.updateWorkflowStep(step.id, {
          status: "failed",
          error_message: msg,
          started_at: startedAt,
          completed_at: completedAt,
        }),
        recordAuditEvent(repo, {
          userId: actorUserId,
          workflowId,
          action: `step:${step.action_name}`,
          resourceType: "workflow_step",
          resourceId: step.id,
          outcome: "failure",
          metadata: { error: msg },
        }),
      ]);
      failedStep = updatedFailed;
      failureError = msg;
      break;
    }
  }

  // If a step failed, cancel remaining pending steps and report partial execution
  if (failedStep) {
    for (const step of steps) {
      if (step.step_order > failedStep.step_order && step.status === "pending") {
        await repo.updateWorkflowStep(step.id, {
          status: "cancelled",
          error_message: `Cancelled because prior step '${failedStep.action_name}' failed.`,
        });
      }
    }

    const partialSummary = {
      partialExecution: true,
      completedSteps,
      failedStep: {
        id: failedStep.id,
        action_name: failedStep.action_name,
        error_message: failureError,
        safeToRetry: SAFE_RETRYABLE_ACTIONS.has(failedStep.action_name),
      },
    };

    const updatedWf = await repo.updateWorkflow(workflowId, {
      status: "failed",
      result_summary: partialSummary,
    });

    await recordAuditEvent(repo, {
      userId: actorUserId,
      workflowId,
      action: "workflow_failed",
      resourceType: "workflow",
      resourceId: workflowId,
      outcome: "failure",
      metadata: partialSummary,
    });

    const finalSteps = await repo.getWorkflowSteps(workflowId);
    return {
      workflow: updatedWf,
      steps: finalSteps,
      resultSummary: partialSummary,
    };
  }

  // Independent final state verification (even if verify_transaction_status wasn't explicitly listed)
  const verification =
    ctx.verification ??
    (await verifyExecutionState(repo, {
      checkType: ctx.retriedUpdates ? "retry_state" : "general",
      dateRange: ctx.dateRange,
      filterStatus: ctx.filterStatus,
      minAmount: ctx.minAmount,
      filteredTransactions: ctx.workingTransactions,
      retriedUpdates: ctx.retriedUpdates?.map((u) => ({
        id: u.id,
        expectedStatus: u.expectedStatus,
        expectedRetryCount: u.expectedRetryCount,
      })),
      reportTotalCount: ctx.report?.totalCount,
      reportTotalAmount: ctx.report?.totalAmount,
    }));

  const finalStatus = verification.verified ? "completed" : "failed";
  const resultSummary: Record<string, unknown> = {
    intent: workflow.intent,
    completedSteps,
    totalInRange: ctx.allRangeTransactions.length,
    matchedCount: ctx.workingTransactions.length,
    totalAmount: Number(
      ctx.workingTransactions
        .reduce((s, t) => s + Number(t.amount), 0)
        .toFixed(2)
    ),
    failureAnalysis: ctx.failureAnalysis ?? null,
    failureRate: ctx.failureRate ?? null,
    statistics: ctx.statistics ?? null,
    report: ctx.report
      ? {
          title: ctx.report.title,
          format: ctx.report.format,
          generatedAt: ctx.report.generatedAt,
          totalCount: ctx.report.totalCount,
          totalAmount: ctx.report.totalAmount,
          summaryText: ctx.report.summaryText,
        }
      : null,
    retrySummary: ctx.retriedUpdates
      ? {
          attemptedCount: ctx.retriedUpdates.length,
          recoveredCount: ctx.retriedUpdates.filter(
            (u) => u.expectedStatus === "success"
          ).length,
          stillFailedCount: ctx.retriedUpdates.filter(
            (u) => u.expectedStatus !== "success"
          ).length,
          updates: ctx.retriedUpdates,
        }
      : null,
    hasCsvExport: Boolean(ctx.csvContent),
    csvContent: ctx.csvContent ?? null,
    transactions: ctx.workingTransactions.slice(0, 100),
    verification,
  };

  const completedWf = await repo.updateWorkflow(workflowId, {
    status: finalStatus,
    result_summary: resultSummary,
    completed_at: new Date().toISOString(),
  });

  if (effectiveKey) {
    await repo.saveIdempotencyResponse(effectiveKey, resultSummary);
  }

  await recordAuditEvent(repo, {
    userId: actorUserId,
    workflowId,
    action: verification.verified
      ? "workflow_completed_verified"
      : "workflow_verification_failed",
    resourceType: "workflow",
    resourceId: workflowId,
    outcome: verification.verified ? "success" : "failure",
    metadata: {
      intent: workflow.intent,
      matchedCount: ctx.workingTransactions.length,
      verification,
    },
  });

  const finalSteps = await repo.getWorkflowSteps(workflowId);
  return {
    workflow: completedWf,
    steps: finalSteps,
    resultSummary,
  };
}

export async function retryFailedWorkflowSafely(params: {
  repo: OpsRepository;
  workflowId: string;
  actorUserId: string;
  actorRole: UserRole;
}): Promise<ExecuteWorkflowResult> {
  const { repo, workflowId, actorUserId, actorRole } = params;
  const workflow = await repo.getWorkflowById(workflowId);
  if (!workflow) throw new Error("Workflow not found.");
  if (workflow.status !== "failed") {
    throw new Error("Only failed workflows can be retried.");
  }

  const steps = await repo.getWorkflowSteps(workflowId);
  const failedStep = steps.find((s) => s.status === "failed");
  if (!failedStep) {
    throw new Error("No failed step found to retry.");
  }

  if (!SAFE_RETRYABLE_ACTIONS.has(failedStep.action_name)) {
    await recordAuditEvent(repo, {
      userId: actorUserId,
      workflowId,
      action: "workflow_retry_blocked_unsafe",
      resourceType: "workflow",
      resourceId: workflowId,
      outcome: "denied",
      metadata: { failedAction: failedStep.action_name },
    });
    throw new Error(
      `Action '${failedStep.action_name}' modifies financial/transaction state and cannot be blindly re-executed.`
    );
  }

  const prevRetryCount = Number(
    (workflow.result_summary?.safeRetryCount as number | undefined) ?? 0
  );
  if (prevRetryCount >= 2) {
    throw new Error("Maximum safe workflow retry limit (2) reached.");
  }

  // Reset steps to pending so safe read/analyze pipeline executes cleanly
  for (const s of steps) {
    if (s.node_type !== "approval") {
      await repo.updateWorkflowStep(s.id, {
        status: "pending",
        error_message: null,
        output: null,
        started_at: null,
        completed_at: null,
      });
    }
  }

  await repo.updateWorkflow(workflowId, {
    status: "pending",
    result_summary: {
      ...(workflow.result_summary ?? {}),
      safeRetryCount: prevRetryCount + 1,
    },
  });

  await recordAuditEvent(repo, {
    userId: actorUserId,
    workflowId,
    action: "workflow_safe_retry_started",
    resourceType: "workflow",
    resourceId: workflowId,
    outcome: "pending",
    metadata: {
      failedAction: failedStep.action_name,
      retryAttempt: prevRetryCount + 1,
    },
  });

  const res = await executeWorkflowById({
    repo,
    workflowId,
    actorUserId,
    actorRole,
    idempotencyKey: `safe-retry-${workflowId}-${prevRetryCount + 1}`,
  });

  return res;
}
