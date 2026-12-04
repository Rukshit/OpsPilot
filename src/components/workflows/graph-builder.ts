import type { Edge, Node } from "@xyflow/react";
import { formatDurationMs } from "@/lib/utils";
import type {
  WorkflowNodeType,
  WorkflowRecord,
  WorkflowStatus,
  WorkflowStepRecord,
} from "@/types/opspilot";

export interface WorkflowNodeData extends Record<string, unknown> {
  label: string;
  nodeType: WorkflowNodeType;
  actionName: string;
  description: string;
  status: WorkflowStatus;
  duration: string | null;
  errorMessage: string | null;
}

export function buildWorkflowGraph(
  workflow: Pick<WorkflowRecord, "id" | "status" | "intent" | "execution_plan">,
  steps: WorkflowStepRecord[]
): { nodes: Node<WorkflowNodeData>[]; edges: Edge[] } {
  const nodes: Node<WorkflowNodeData>[] = [];
  const edges: Edge[] = [];

  const sortedSteps = [...steps].sort((a, b) => a.step_order - b.step_order);
  const startStatus: WorkflowStatus =
    workflow.status === "pending" ? "pending" : "completed";

  const items: Array<{
    id: string;
    data: WorkflowNodeData;
  }> = [
    {
      id: "node-start",
      data: {
        label: "Start",
        nodeType: "start",
        actionName: "intent_received",
        description: `Intent: ${workflow.intent}`,
        status: startStatus,
        duration: null,
        errorMessage: null,
      },
    },
    ...sortedSteps.map((step) => ({
      id: `node-step-${step.id}`,
      data: {
        label: step.step_name,
        nodeType: step.node_type,
        actionName: step.action_name,
        description:
          (step.parameters?.description as string | undefined) ||
          step.step_name,
        status: step.status,
        duration: formatDurationMs(step.started_at, step.completed_at),
        errorMessage: step.error_message,
      },
    })),
    {
      id: "node-end",
      data: {
        label: "End",
        nodeType: "end",
        actionName: "workflow_complete",
        description:
          workflow.status === "completed"
            ? "Execution & verification finished"
            : workflow.status === "failed"
              ? "Workflow halted with error"
              : workflow.status === "waiting_for_approval"
                ? "Paused for human authorization"
                : workflow.status === "cancelled"
                  ? "Workflow cancelled"
                  : "Awaiting execution",
        status:
          workflow.status === "completed" ||
          workflow.status === "failed" ||
          workflow.status === "cancelled"
            ? workflow.status
            : "pending",
        duration: null,
        errorMessage: null,
      },
    },
  ];

  const xSpacing = 278;
  const yCenter = 90;

  items.forEach((item, index) => {
    nodes.push({
      id: item.id,
      type: "workflowNode",
      position: { x: index * xSpacing, y: yCenter },
      data: item.data,
    });

    if (index > 0) {
      const prev = items[index - 1];
      const isRunning = item.data.status === "running";
      const isCompleted = prev.data.status === "completed";
      const isFailed = item.data.status === "failed";
      const isWaiting = item.data.status === "waiting_for_approval";
      edges.push({
        id: `edge-${prev.id}-${item.id}`,
        source: prev.id,
        target: item.id,
        animated: isRunning || (isCompleted && item.data.status !== "completed" && !isFailed),
        style: {
          stroke: isFailed
            ? "#F16F75"
            : isCompleted
              ? "#21C78A"
              : isRunning
                ? "#65B7FF"
                : isWaiting
                  ? "#F2B84B"
                  : "rgba(101, 146, 214, 0.35)",
          strokeWidth: 2,
        },
      });
    }
  });

  return { nodes, edges };
}
