"use client";

import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import {
  ReactFlow,
  Background,
  Controls,
  MiniMap,
} from "@xyflow/react";
import { WorkflowNode } from "@/components/workflows/workflow-node";
import { buildWorkflowGraph } from "@/components/workflows/graph-builder";
import type { WorkflowRecord, WorkflowStepRecord } from "@/types/opspilot";

const nodeTypes = {
  workflowNode: WorkflowNode,
};

interface WorkflowGraphProps {
  workflow: Pick<WorkflowRecord, "id" | "status" | "intent" | "execution_plan">;
  steps: WorkflowStepRecord[];
  heightClassName?: string;
}

export function WorkflowGraph({
  workflow,
  steps,
  heightClassName = "h-[320px]",
}: WorkflowGraphProps) {
  const { nodes, edges } = useMemo(
    () => buildWorkflowGraph(workflow, steps),
    [workflow, steps]
  );

  return (
    <div
      className={`${heightClassName} w-full overflow-hidden rounded-xl border border-slate-800 bg-[#070b15]`}
    >
      <ReactFlow
        nodes={nodes}
        edges={edges}
        nodeTypes={nodeTypes}
        fitView
        fitViewOptions={{ padding: 0.2 }}
        proOptions={{ hideAttribution: true }}
        nodesDraggable={false}
        nodesConnectable={false}
      >
        <Background color="#1e293b" gap={20} size={1} />
        <Controls className="!bg-slate-900 !border-slate-700 [&>button]:!bg-slate-900 [&>button]:!border-slate-700 [&>button]:!text-slate-300" />
        <MiniMap
          nodeColor="#3b82f6"
          maskColor="rgba(6, 10, 19, 0.75)"
          className="!bg-slate-950 !border-slate-800"
        />
      </ReactFlow>
    </div>
  );
}
