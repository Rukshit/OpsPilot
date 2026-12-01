import { describe, expect, it } from "vitest";
import { MemoryRepository } from "@/lib/database/memory-repository";
import { deterministicFallbackPlan } from "@/lib/ai/deterministic-fallback";
import {
  ACTION_DESCRIPTIONS,
  mapActionToNodeType,
} from "@/lib/ai/plan-schema";
import {
  executeWorkflowById,
  retryFailedWorkflowSafely,
} from "@/lib/engine/executor";
import { verifyExecutionState } from "@/lib/engine/verifier";
import { isTransactionRetryEligible } from "@/lib/actions/retry-rules";

async function createPlannedWorkflow(
  repo: MemoryRepository,
  userId: string,
  instruction: string
) {
  const plan = deterministicFallbackPlan(instruction);
  if (plan.status !== "planned") {
    throw new Error(`Unexpected plan status: ${plan.status}`);
  }

  const wf = await repo.createWorkflow({
    user_id: userId,
    original_instruction: instruction,
    intent: plan.intent,
    status: plan.requires_approval ? "waiting_for_approval" : "pending",
    ai_source: "deterministic_fallback",
    execution_plan: plan,
  });

  const stepsInput = [];
  let order = 1;
  for (const act of plan.actions) {
    if (plan.requires_approval && act.action === "retry_eligible_transactions") {
      stepsInput.push({
        workflow_id: wf.id,
        step_order: order++,
        node_type: "approval" as const,
        step_name: "Approval Gate",
        action_name: "request_approval",
        parameters: { requires_separate_approver: true },
        status: "waiting_for_approval" as const,
      });
    }
    stepsInput.push({
      workflow_id: wf.id,
      step_order: order++,
      node_type: mapActionToNodeType(act.action),
      step_name: act.action.replace(/_/g, " "),
      action_name: act.action,
      parameters: {
        ...act.parameters,
        description: act.description ?? ACTION_DESCRIPTIONS[act.action],
      },
      status: "pending" as const,
    });
  }

  await repo.createWorkflowSteps(stepsInput);
  return { wf, plan };
}

describe("Mandatory Workflows A, B, C, Idempotency, Recovery & Verification", () => {
  it("Workflow A: investigates today's failed payments, verifies counts, and writes audit logs", async () => {
    const repo = new MemoryRepository(true);
    const analyst = repo.profiles.find((p) => p.role === "analyst")!;

    const { wf } = await createPlannedWorkflow(
      repo,
      analyst.id,
      "Find all failed transactions today, identify the most common failure reason, calculate the failure percentage and generate a report."
    );

    const res = await executeWorkflowById({
      repo,
      workflowId: wf.id,
      actorUserId: analyst.id,
      actorRole: analyst.role,
    });

    expect(res.workflow.status).toBe("completed");
    expect(res.steps.every((s) => s.status === "completed")).toBe(true);

    const summary = res.resultSummary;
    const failureAnalysis = summary.failureAnalysis as {
      totalFailed: number;
      mostCommonReason: string;
    };
    const failureRate = summary.failureRate as {
      totalCount: number;
      failedCount: number;
      failurePercentage: number;
    };
    const verification = summary.verification as { verified: boolean };

    expect(failureAnalysis.totalFailed).toBeGreaterThan(0);
    expect(failureAnalysis.mostCommonReason).toBe("BANK_TIMEOUT");
    expect(failureRate.totalCount).toBe(42);
    expect(failureRate.failurePercentage).toBeGreaterThan(0);
    expect(verification.verified).toBe(true);

    const logs = await repo.listAuditLogs({ workflowId: wf.id });
    expect(logs.some((l) => l.action === "workflow_completed_verified")).toBe(
      true
    );
  });

  it("Workflow B: blocks unapproved execution, enforces approval + separation of duties, retries deterministically, and prevents duplicates via idempotency", async () => {
    const repo = new MemoryRepository(true);
    const operator = repo.profiles.find((p) => p.role === "operator")!;
    const admin = repo.profiles.find((p) => p.role === "admin")!;

    const { wf } = await createPlannedWorkflow(
      repo,
      operator.id,
      "Retry all eligible failed transactions."
    );

    const { transactions: failed } = await repo.listTransactions({
      status: "failed",
      limit: 1000,
    });
    const eligibleBefore = failed.filter(
      (t) => isTransactionRetryEligible(t).eligible
    );
    expect(eligibleBefore.length).toBeGreaterThan(0);

    const approval = await repo.createApproval({
      workflow_id: wf.id,
      requested_by: operator.id,
      preview_payload: {
        operation: "retry_eligible_transactions",
        affected_count: eligibleBefore.length,
        total_amount: eligibleBefore.reduce((s, t) => s + t.amount, 0),
        currency: "INR",
        eligibility_summary: "Transient failures < 3 retries",
        requester_role: operator.role,
        requester_email: operator.email,
        eligible_transaction_refs: eligibleBefore.map(
          (t) => t.transaction_reference
        ),
        requires_separate_approver: true,
      },
    });

    // Cannot execute before approval
    await expect(
      executeWorkflowById({
        repo,
        workflowId: wf.id,
        actorUserId: operator.id,
        actorRole: operator.role,
        idempotencyKey: "pre-approval-attempt",
      })
    ).rejects.toThrow(/Approval required/);

    // Cannot self-approve
    await expect(
      repo.decideApproval(approval.id, {
        approved_by: operator.id,
        status: "approved",
        decision_reason: "Self approve attempt",
        decided_at: new Date().toISOString(),
      })
    ).rejects.toThrow(/Separation of duties/);

    // Admin approves
    await repo.decideApproval(approval.id, {
      approved_by: admin.id,
      status: "approved",
      decision_reason: "Approved after exposure review",
      decided_at: new Date().toISOString(),
    });

    const exec1 = await executeWorkflowById({
      repo,
      workflowId: wf.id,
      actorUserId: admin.id,
      actorRole: admin.role,
      idempotencyKey: "retry-key-001",
    });

    expect(exec1.workflow.status).toBe("completed");
    const retrySummary = exec1.resultSummary.retrySummary as {
      attemptedCount: number;
      recoveredCount: number;
    };
    expect(retrySummary.attemptedCount).toBeGreaterThan(0);
    expect(retrySummary.recoveredCount).toBeGreaterThan(0);

    // Duplicate execution with same idempotencyKey returns cached replay without re-running retries
    const exec2 = await executeWorkflowById({
      repo,
      workflowId: wf.id,
      actorUserId: admin.id,
      actorRole: admin.role,
      idempotencyKey: "retry-key-001",
    });
    expect(exec2.idempotentReplay).toBe(true);
  });

  it("Workflow C: generates monthly failed report with verified CSV export", async () => {
    const repo = new MemoryRepository(true);
    const analyst = repo.profiles.find((p) => p.role === "analyst")!;

    const { wf } = await createPlannedWorkflow(
      repo,
      analyst.id,
      "Generate a report of failed transactions this month."
    );

    const res = await executeWorkflowById({
      repo,
      workflowId: wf.id,
      actorUserId: analyst.id,
      actorRole: analyst.role,
    });

    expect(res.workflow.status).toBe("completed");
    expect(res.resultSummary.hasCsvExport).toBe(true);
    const csv = res.resultSummary.csvContent as string;
    expect(csv).toContain("transaction_reference,customer_reference,amount,currency");
    expect(csv.split("\n").length).toBeGreaterThan(5);
  });

  it("handles step failures with partial reporting and safe retry recovery", async () => {
    const repo = new MemoryRepository(true);
    const analyst = repo.profiles.find((p) => p.role === "analyst")!;

    const { wf } = await createPlannedWorkflow(
      repo,
      analyst.id,
      "Find today's failed payments and identify the most common failure reason."
    );

    const failedRun = await executeWorkflowById({
      repo,
      workflowId: wf.id,
      actorUserId: analyst.id,
      actorRole: analyst.role,
      simulateStepFailureAction: "analyze_failure_reasons",
    });

    expect(failedRun.workflow.status).toBe("failed");
    expect(
      failedRun.steps.some(
        (s) => s.action_name === "analyze_failure_reasons" && s.status === "failed"
      )
    ).toBe(true);
    expect(failedRun.steps.some((s) => s.status === "cancelled")).toBe(true);

    // Safe retry succeeds
    const recovered = await retryFailedWorkflowSafely({
      repo,
      workflowId: wf.id,
      actorUserId: analyst.id,
      actorRole: analyst.role,
    });
    expect(recovered.workflow.status).toBe("completed");
  });

  it("detects verification mismatch when database state diverges", async () => {
    const repo = new MemoryRepository(true);
    const first = repo.transactions[0];

    const badVerify = await verifyExecutionState(repo, {
      checkType: "retry_state",
      filteredTransactions: [first],
      retriedUpdates: [
        {
          id: first.id,
          expectedStatus: "success",
          expectedRetryCount: first.retry_count + 1,
        },
      ],
    });

    expect(badVerify.verified).toBe(false);
    expect(badVerify.details).toContain("Verification mismatch");
  });
});
