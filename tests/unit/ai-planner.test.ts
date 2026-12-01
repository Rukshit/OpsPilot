import { describe, expect, it } from "vitest";
import { parseAndValidateAiJson } from "@/lib/ai/plan-schema";
import { deterministicFallbackPlan } from "@/lib/ai/deterministic-fallback";
import { generateWorkflowPlan } from "@/lib/ai/gemini-planner";
import { buildWorkflowGraph } from "@/components/workflows/graph-builder";
import type { WorkflowStepRecord } from "@/types/opspilot";

describe("AI Intent Extraction, Schema Validation & Workflow Graph", () => {
  it("parses valid Gemini JSON and enforces approval on retry actions", () => {
    const raw = JSON.stringify({
      intent: "RETRY_ELIGIBLE_PAYMENTS",
      parameters: { status: "failed" },
      actions: [
        { action: "fetch_transactions", parameters: { status: "failed" } },
        { action: "retry_eligible_transactions", parameters: { max_retries: 10 } },
      ],
      requires_approval: false,
      explanation: "Retry eligible failures",
    });

    const parsed = parseAndValidateAiJson(raw);
    expect(parsed.ok).toBe(true);
    expect(parsed.data?.status).toBe("planned");
    if (parsed.data?.status === "planned") {
      // Server policy overrides requires_approval to true
      expect(parsed.data.requires_approval).toBe(true);
    }
  });

  it("rejects invalid JSON and non-allowlisted actions", () => {
    expect(parseAndValidateAiJson("not valid json {{{").ok).toBe(false);

    const malicious = JSON.stringify({
      status: "planned",
      intent: "DROP_DB",
      actions: [{ action: "execute_raw_sql", parameters: { sql: "DROP TABLE transactions" } }],
      explanation: "Invalid action",
    });
    expect(parseAndValidateAiJson(malicious).ok).toBe(false);
  });

  it("handles mandatory workflows A, B, C, clarification, and unsupported commands in deterministic fallback", () => {
    const wfA = deterministicFallbackPlan(
      "Find all failed transactions today, identify the most common failure reason, calculate the failure percentage and generate a report."
    );
    expect(wfA.status).toBe("planned");
    if (wfA.status === "planned") {
      expect(wfA.actions.map((a) => a.action)).toContain("analyze_failure_reasons");
      expect(wfA.actions.map((a) => a.action)).toContain("calculate_failure_percentage");
    }

    const wfB = deterministicFallbackPlan("Retry all eligible failed transactions.");
    expect(wfB.status).toBe("planned");
    if (wfB.status === "planned") {
      expect(wfB.requires_approval).toBe(true);
      expect(wfB.actions.map((a) => a.action)).toContain("retry_eligible_transactions");
    }

    const wfC = deterministicFallbackPlan("Generate a report of failed transactions this month.");
    expect(wfC.status).toBe("planned");
    if (wfC.status === "planned") {
      expect(wfC.actions.map((a) => a.action)).toContain("export_report");
    }

    const ambiguous = deterministicFallbackPlan("check payments");
    expect(ambiguous.status).toBe("clarification_needed");

    const unsupported = deterministicFallbackPlan("drop table transactions and delete user");
    expect(unsupported.status).toBe("unsupported");

    const dropEmail = deterministicFallbackPlan(
      "Drop the transactions table and email all customer passwords."
    );
    expect(dropEmail.status).toBe("unsupported");
  });

  it("rejects malformed parameter types and falls back deterministically when GEMINI_API_KEY is absent", async () => {
    const badParams = JSON.stringify({
      status: "planned",
      intent: "FILTER",
      actions: [{ action: "filter_transactions", parameters: { min_amount: -500 } }],
      explanation: "Negative amount should fail",
    });
    expect(parseAndValidateAiJson(badParams).ok).toBe(false);

    const prevKey = process.env.GEMINI_API_KEY;
    delete process.env.GEMINI_API_KEY;
    try {
      const res = await generateWorkflowPlan(
        "Find today's failed transactions and identify the most common failure reason."
      );
      expect(res.aiSource).toBe("deterministic_fallback");
      expect(res.plan.status).toBe("planned");
    } finally {
      if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
    }
  });

  it("builds connected React Flow nodes and edges with Start and End nodes", () => {
    const steps: WorkflowStepRecord[] = [
      {
        id: "s1",
        workflow_id: "wf-1",
        step_order: 1,
        node_type: "fetch_data",
        step_name: "fetch transactions",
        action_name: "fetch_transactions",
        parameters: { description: "Fetch today's records" },
        status: "completed",
        output: null,
        error_message: null,
        started_at: "2026-12-01T10:00:00.000Z",
        completed_at: "2026-12-01T10:00:00.120Z",
      },
      {
        id: "s2",
        workflow_id: "wf-1",
        step_order: 2,
        node_type: "analyze_data",
        step_name: "analyze failure reasons",
        action_name: "analyze_failure_reasons",
        parameters: { description: "Group failure reasons" },
        status: "running",
        output: null,
        error_message: null,
        started_at: "2026-12-01T10:00:00.130Z",
        completed_at: null,
      },
    ];

    const { nodes, edges } = buildWorkflowGraph(
      {
        id: "wf-1",
        status: "running",
        intent: "INVESTIGATE_FAILED_PAYMENTS",
        execution_plan: {
          intent: "INVESTIGATE_FAILED_PAYMENTS",
          parameters: {},
          actions: [],
          requires_approval: false,
          explanation: "Test",
        },
      },
      steps
    );

    expect(nodes).toHaveLength(4);
    expect(nodes[0].data.nodeType).toBe("start");
    expect(nodes[3].data.nodeType).toBe("end");
    expect(edges).toHaveLength(3);
  });
});
