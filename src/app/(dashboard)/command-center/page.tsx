"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { motion, AnimatePresence } from "motion/react";
import {
  Sparkles,
  Play,
  Loader2,
  AlertCircle,
  HelpCircle,
  Ban,
  ArrowUpRight,
  Cpu,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { WorkflowGraph } from "@/components/workflows/workflow-graph";
import { ApprovalGateCard } from "@/components/command-center/approval-gate-card";
import { ExecutionResults } from "@/components/command-center/execution-results";
import { WorkflowStatusBadge } from "@/components/shared/status-badge";
import { useToast } from "@/components/ui/toast";
import type {
  AiSource,
  ApprovalRecord,
  Profile,
  WorkflowRecord,
  WorkflowStepRecord,
} from "@/types/opspilot";

const EXAMPLE_COMMANDS = [
  "Find all failed transactions today, identify the most common failure reason, calculate the failure percentage and generate a report.",
  "Find today's failed payments and identify the most common failure reason.",
  "Retry all eligible failed transactions.",
  "Generate a report of failed transactions this month.",
  "Show transactions above ₹50,000.",
  "Compare successful and failed payments this week.",
  "Find unusual payment activity.",
  "Calculate today's failure percentage.",
];

export default function CommandCenterPage() {
  const { pushToast } = useToast();
  const [instruction, setInstruction] = useState("");
  const [planning, setPlanning] = useState(false);
  const [executing, setExecuting] = useState(false);
  const [retrying, setRetrying] = useState(false);
  const [deciding, setDeciding] = useState(false);

  const [currentUser, setCurrentUser] = useState<Profile | null>(null);
  const [recentWorkflows, setRecentWorkflows] = useState<WorkflowRecord[]>([]);

  const [error, setError] = useState<string | null>(null);
  const [aiSource, setAiSource] = useState<AiSource | null>(null);
  const [modelUsed, setModelUsed] = useState<string | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [clarification, setClarification] = useState<{
    question: string;
    explanation: string;
  } | null>(null);
  const [unsupported, setUnsupported] = useState<{
    reason: string;
    supportedActions: string[];
  } | null>(null);

  const [workflow, setWorkflow] = useState<WorkflowRecord | null>(null);
  const [steps, setSteps] = useState<WorkflowStepRecord[]>([]);
  const [approval, setApproval] = useState<ApprovalRecord | null>(null);

  useEffect(() => {
    let active = true;
    Promise.all([
      fetch("/api/auth/me", { cache: "no-store" }).then((r) => r.json()),
      fetch("/api/workflows", { cache: "no-store" }).then((r) => r.json()),
    ])
      .then(([meJson, wfJson]) => {
        if (!active) return;
        setCurrentUser(meJson.profile ?? null);
        setRecentWorkflows((wfJson.data ?? []).slice(0, 5));
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  async function refreshRecentWorkflows() {
    const res = await fetch("/api/workflows", { cache: "no-store" });
    if (res.ok) {
      const json = await res.json();
      setRecentWorkflows((json.data ?? []).slice(0, 5));
    }
  }

  async function submitPlanRequest() {
    if (!instruction.trim()) return;

    setPlanning(true);
    setError(null);
    setClarification(null);
    setUnsupported(null);
    setWorkflow(null);
    setSteps([]);
    setApproval(null);

    try {
      const res = await fetch("/api/ai/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ instruction: instruction.trim() }),
      });
      const json = await res.json();

      if (!res.ok) {
        setError(json.error ?? "Failed to generate workflow plan");
        return;
      }

      setAiSource(json.aiSource ?? null);
      setModelUsed(json.modelUsed ?? null);
      setFallbackReason(json.fallbackReason ?? null);

      if (json.status === "clarification_needed") {
        setClarification({
          question: json.clarificationQuestion,
          explanation: json.explanation,
        });
        return;
      }

      if (json.status === "unsupported") {
        setUnsupported({
          reason: json.unsupportedReason,
          supportedActions: json.supportedActions ?? [],
        });
        return;
      }

      setWorkflow(json.workflow);
      setSteps(json.steps ?? []);
      setApproval(json.approval ?? null);
      void refreshRecentWorkflows();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to connect to AI planner"
      );
    } finally {
      setPlanning(false);
    }
  }

  async function handlePlan(e: React.FormEvent) {
    e.preventDefault();
    await submitPlanRequest();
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
          "Idempotency-Key": `ui-exec-${workflow.id}`,
        },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Workflow execution failed");
        return;
      }
      setWorkflow(json.data.workflow);
      setSteps(json.data.steps ?? []);
      pushToast({
        tone: json.data.workflow.status === "completed" ? "success" : "error",
        title:
          json.data.workflow.status === "completed"
            ? "Workflow Verified & Completed"
            : "Workflow Halted",
        description: `Intent: ${json.data.workflow.intent}`,
      });
      void refreshRecentWorkflows();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Workflow execution failed"
      );
    } finally {
      setExecuting(false);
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
          idempotencyKey: `cc-decision-${approval.id}`,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Approval decision failed");
        return;
      }
      setApproval(json.data.approval);
      if (json.data.executionResult) {
        setWorkflow(json.data.executionResult.workflow);
        setSteps(json.data.executionResult.steps ?? []);
      } else if (workflow) {
        const wfRes = await fetch(`/api/workflows/${workflow.id}`, {
          cache: "no-store",
        });
        if (wfRes.ok) {
          const wfJson = await wfRes.json();
          setWorkflow(wfJson.data.workflow);
          setSteps(wfJson.data.steps ?? []);
        }
      }
      pushToast({
        tone: decision === "approved" ? "success" : "info",
        title:
          decision === "approved"
            ? "Approved & Executed"
            : "Workflow Rejected",
      });
      void refreshRecentWorkflows();
    } finally {
      setDeciding(false);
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
        setError(json.error ?? "Retry failed");
        return;
      }
      setWorkflow(json.data.workflow);
      setSteps(json.data.steps ?? []);
      pushToast({
        tone: "success",
        title: "Safe Step Recovery Completed",
      });
    } finally {
      setRetrying(false);
    }
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="AI Command Center"
        description="Express payment operations goals in natural language. OpsPilot translates intent into allowlisted workflows, checks RBAC, and verifies PostgreSQL outcomes."
      />

      <Card className="ops-surface-elevated border-[#3985FF]/30">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <CardTitle className="flex items-center gap-2 text-base text-[#F4F7FC]">
              <span className="flex h-7 w-7 items-center justify-center rounded-lg border border-[#3985FF]/40 bg-[#3985FF]/15 text-[#65B7FF]">
                <Sparkles className="h-3.5 w-3.5" />
              </span>
              Natural-Language Operations Command
            </CardTitle>
            <span className="hidden sm:inline-flex items-center gap-1.5 text-[11px] text-[#9AA9BD]">
              <Cpu className="h-3.5 w-3.5 text-[#65B7FF]" />
              Zod + Allowlisted Registry
            </span>
          </div>
          <CardDescription>
            Press <kbd className="rounded border border-[#6592D6]/25 bg-[#080B12] px-1.5 py-0.5 font-mono text-[10px] text-[#F4F7FC]">Ctrl+Enter</kbd> or click Generate Workflow Plan to preview the execution DAG before any action runs.
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <form onSubmit={handlePlan} className="space-y-3">
            <Textarea
              value={instruction}
              onChange={(e) => setInstruction(e.target.value)}
              onKeyDown={(e) => {
                if ((e.ctrlKey || e.metaKey) && e.key === "Enter") {
                  e.preventDefault();
                  void submitPlanRequest();
                }
              }}
              placeholder='e.g. "Find all failed transactions today, identify the most common failure reason, calculate the failure percentage and generate a report."'
              rows={3}
              className="text-sm"
            />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA9BD]">
                {aiSource && (
                  <Badge
                    variant={aiSource === "gemini" ? "default" : "warning"}
                  >
                    {aiSource === "gemini"
                      ? `Planner: Gemini AI${modelUsed ? ` (${modelUsed})` : ""}`
                      : "Planner: Deterministic Demo Fallback"}
                  </Badge>
                )}
                {fallbackReason && (
                  <span className="text-[11px] text-[#F2B84B]">
                    ({fallbackReason})
                  </span>
                )}
              </div>
              <Button type="submit" disabled={planning || !instruction.trim()}>
                {planning ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    Interpreting Intent...
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    Generate Workflow Plan
                  </>
                )}
              </Button>
            </div>
          </form>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-medium text-[#9AA9BD]">
              Suggested Operational Commands
            </p>
            <div className="flex flex-wrap gap-2">
              {EXAMPLE_COMMANDS.map((cmd) => (
                <button
                  key={cmd}
                  type="button"
                  onClick={() => setInstruction(cmd)}
                  className="rounded-xl border border-[#6592D6]/20 bg-[#080B12]/70 px-3 py-1.5 text-left text-xs text-[#9AA9BD] transition-all hover:border-[#3985FF]/45 hover:bg-[#151F30] hover:text-[#F4F7FC] cursor-pointer"
                >
                  {cmd}
                </button>
              ))}
            </div>
          </div>

          {recentWorkflows.length > 0 && (
            <div className="space-y-1.5 border-t border-[#6592D6]/15 pt-3">
              <p className="text-xs font-medium text-[#9AA9BD]">
                Recent Persisted Commands
              </p>
              <div className="flex flex-wrap gap-2">
                {recentWorkflows.map((rw) => (
                  <Link
                    key={rw.id}
                    href={`/workflows/${rw.id}`}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#6592D6]/18 bg-[#080B12]/70 px-2.5 py-1 text-[11px] text-[#9AA9BD] transition-colors hover:border-[#65B7FF]/40 hover:text-[#F4F7FC]"
                  >
                    <span className="max-w-[220px] truncate">
                      {rw.original_instruction}
                    </span>
                    <WorkflowStatusBadge status={rw.status} />
                  </Link>
                ))}
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <AnimatePresence mode="wait">
        {error && (
          <motion.div
            key="cc-error"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="flex items-start gap-2.5 rounded-2xl border border-[#F16F75]/45 bg-[#F16F75]/12 p-4 text-xs text-[#F16F75]"
          >
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-semibold text-[#F4F7FC]">
                Operation Blocked or Failed
              </p>
              <p className="mt-0.5">{error}</p>
            </div>
          </motion.div>
        )}

        {clarification && (
          <motion.div
            key="cc-clarification"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Card className="border-[#F2B84B]/45 bg-[#1b1710]/90">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[#F2B84B]">
                  <HelpCircle className="h-4 w-4" />
                  Clarification Required
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2 text-xs text-[#F4F7FC]">
                <p className="font-medium">{clarification.question}</p>
                <p className="text-[#9AA9BD]">{clarification.explanation}</p>
              </CardContent>
            </Card>
          </motion.div>
        )}

        {unsupported && (
          <motion.div
            key="cc-unsupported"
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
          >
            <Card className="border-[#F16F75]/45 bg-[#1b1116]/90">
              <CardHeader>
                <CardTitle className="flex items-center gap-2 text-[#F16F75]">
                  <Ban className="h-4 w-4" />
                  Unsupported Instruction
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-2.5 text-xs text-[#9AA9BD]">
                <p className="text-[#F4F7FC]">{unsupported.reason}</p>
                <div>
                  <p className="mb-1.5 text-[11px] font-semibold text-[#9AA9BD]">
                    Supported Allowlisted Actions
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {unsupported.supportedActions.map((act) => (
                      <span
                        key={act}
                        className="rounded-lg border border-[#6592D6]/20 bg-[#080B12] px-2 py-0.5 font-mono text-[11px] text-[#65B7FF]"
                      >
                        {act}
                      </span>
                    ))}
                  </div>
                </div>
              </CardContent>
            </Card>
          </motion.div>
        )}
      </AnimatePresence>

      {workflow && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25 }}
          className="space-y-5"
        >
          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <CardTitle className="text-base text-[#F4F7FC]">
                    Execution Plan Preview
                  </CardTitle>
                  <Badge variant="default" className="font-mono">
                    {workflow.intent}
                  </Badge>
                  <WorkflowStatusBadge status={workflow.status} />
                </div>
                <CardDescription>
                  {workflow.execution_plan.explanation}
                </CardDescription>
              </div>

              <div className="flex items-center gap-2">
                <Link href={`/workflows/${workflow.id}`}>
                  <Button variant="outline" size="sm">
                    Inspect Run <ArrowUpRight className="h-3.5 w-3.5" />
                  </Button>
                </Link>
                {workflow.status === "pending" && (
                  <Button
                    variant="success"
                    size="sm"
                    onClick={handleExecute}
                    disabled={executing}
                  >
                    {executing ? (
                      <>
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Executing & Verifying...
                      </>
                    ) : (
                      <>
                        <Play className="h-3.5 w-3.5" />
                        Execute Approved Plan
                      </>
                    )}
                  </Button>
                )}
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <WorkflowGraph workflow={workflow} steps={steps} />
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
        </motion.div>
      )}
    </div>
  );
}
