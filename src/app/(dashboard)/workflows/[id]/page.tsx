"use client";

import { use, useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Play, Loader2, RefreshCw } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WorkflowGraph } from "@/components/workflows/workflow-graph";
import { ApprovalGateCard } from "@/components/command-center/approval-gate-card";
import { ExecutionResults } from "@/components/command-center/execution-results";
import { WorkflowStatusBadge } from "@/components/shared/status-badge";
import { formatDurationMs } from "@/lib/utils";
import type {
  ApprovalRecord,
  Profile,
  WorkflowRecord,
  WorkflowStepRecord,
} from "@/types/opspilot";

export default function WorkflowDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = use(params);
  const [workflow, setWorkflow] = useState<WorkflowRecord | null>(null);
  const [steps, setSteps] = useState<WorkflowStepRecord[]>([]);
  const [approval, setApproval] = useState<ApprovalRecord | null>(null);
  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [executing, setExecuting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [deciding, setDeciding] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch(`/api/workflows/${id}`, { cache: "no-store" }).then(async (r) => ({
        ok: r.ok,
        json: await r.json(),
      })),
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([wfRes, meJson]) => {
        if (!active) return;
        setCurrentUser(meJson.profile ?? null);
        if (!wfRes.ok) {
          setError(wfRes.json.error ?? "Failed to load workflow");
          return;
        }
        setWorkflow(wfRes.json.data.workflow);
        setSteps(wfRes.json.data.steps ?? []);
        setApproval(wfRes.json.data.approval ?? null);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load workflow"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [id]);

  async function reloadWorkflow() {
    setLoading(true);
    try {
      const res = await fetch(`/api/workflows/${id}`, { cache: "no-store" });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to reload workflow");
        return;
      }
      setError(null);
      setWorkflow(json.data.workflow);
      setSteps(json.data.steps ?? []);
      setApproval(json.data.approval ?? null);
    } finally {
      setLoading(false);
    }
  }

  async function handleExecute() {
    if (!workflow) return;
    setExecuting(true);
    setError(null);
    try {
      const res = await fetch(`/api/workflows/${workflow.id}/execute`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `detail-exec-${workflow.id}`,
        },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Execution failed");
        return;
      }
      setWorkflow(json.data.workflow);
      setSteps(json.data.steps ?? []);
    } finally {
      setExecuting(false);
    }
  }

  async function handleSafeRetry() {
    if (!workflow) return;
    setRetrying(true);
    setError(null);
    try {
      const res = await fetch(`/api/workflows/${workflow.id}/retry`, {
        method: "POST",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Safe retry failed");
        return;
      }
      setWorkflow(json.data.workflow);
      setSteps(json.data.steps ?? []);
    } finally {
      setRetrying(false);
    }
  }

  async function handleApprovalDecision(decision: "approved" | "rejected") {
    if (!approval) return;
    setDeciding(true);
    setError(null);
    try {
      const res = await fetch(`/api/approvals/${approval.id}/decision`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          decision,
          idempotencyKey: `wf-detail-decision-${approval.id}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Approval decision failed");
        return;
      }
      await reloadWorkflow();
    } finally {
      setDeciding(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="Workflow Execution Inspector"
        description={
          workflow
            ? workflow.original_instruction
            : "Loading persisted workflow record..."
        }
        actions={
          <>
            <Link href="/workflows">
              <Button variant="outline" size="sm">
                <ArrowLeft className="h-3.5 w-3.5" />
                Back to History
              </Button>
            </Link>
            <Button
              variant="outline"
              size="sm"
              onClick={reloadWorkflow}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            {workflow?.status === "pending" && (
              <Button
                variant="success"
                size="sm"
                onClick={handleExecute}
                disabled={executing}
              >
                {executing ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Play className="h-3.5 w-3.5" />
                )}
                Execute Workflow
              </Button>
            )}
          </>
        }
      />

      {error && (
        <div className="rounded-xl border border-[#F16F75]/40 bg-[#F16F75]/10 p-4 text-xs text-[#F16F75]">
          {error}
        </div>
      )}

      {workflow && (
        <>
          <Card>
            <CardHeader>
              <div className="flex flex-wrap items-center gap-2">
                <CardTitle>Persisted Workflow DAG</CardTitle>
                <Badge variant="default" className="font-mono">
                  {workflow.intent}
                </Badge>
                <WorkflowStatusBadge status={workflow.status} />
                <Badge
                  variant={
                    workflow.ai_source === "gemini" ? "default" : "warning"
                  }
                >
                  {workflow.ai_source === "gemini"
                    ? "Gemini AI"
                    : "Deterministic Fallback"}
                </Badge>
              </div>
              <CardDescription>
                {workflow.execution_plan.explanation}
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <WorkflowGraph workflow={workflow} steps={steps} />

              {steps.length > 0 && (
                <div className="space-y-2 border-t border-[#6592D6]/15 pt-4">
                  <p className="text-xs font-semibold text-[#F4F7FC]">
                    Execution Step Timeline
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {steps.map((step) => (
                      <div
                        key={step.id}
                        className="rounded-xl border border-[#6592D6]/15 bg-[#080B12]/70 p-3 text-xs"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono font-semibold text-[#65B7FF]">
                            {step.step_order}. {step.action_name}
                          </span>
                          <WorkflowStatusBadge status={step.status} />
                        </div>
                        <p className="mt-1 text-[11px] text-[#9AA9BD]">
                          Duration:{" "}
                          {formatDurationMs(
                            step.started_at,
                            step.completed_at
                          ) ?? "—"}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </CardContent>
          </Card>

          {approval && (
            <ApprovalGateCard
              approval={approval}
              currentUser={currentUser}
              onDecide={handleApprovalDecision}
              deciding={deciding}
            />
          )}

          <ExecutionResults
            workflow={workflow}
            onSafeRetry={handleSafeRetry}
            retrying={retrying}
          />
        </>
      )}
    </div>
  );
}
