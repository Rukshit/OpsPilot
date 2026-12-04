"use client";

import "@xyflow/react/dist/style.css";
import { useMemo } from "react";
import { ReactFlow, Background, Controls, MiniMap } from "@xyflow/react";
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
  heightClassName = "h-[330px]",
}: WorkflowGraphProps) {
  const { nodes, edges } = useMemo(
    () => buildWorkflowGraph(workflow, steps),
    [workflow, steps]
  );

  return (
    <div
      className={`${heightClassName} w-full overflow-hidden rounded-2xl border border-[#6592D6]/20 bg-[#080B12]`}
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
        <Background color="rgba(101, 183, 255, 0.14)" gap={22} size={1} />
        <Controls className="!bg-[#101725] !border-[#6592D6]/25 [&>button]:!bg-[#101725] [&>button]:!border-[#6592D6]/20 [&>button]:!text-[#9AA9BD]" />
        <MiniMap
          nodeColor="#3985FF"
          maskColor="rgba(8, 11, 18, 0.78)"
          className="!bg-[#101725] !border-[#6592D6]/20"
        />
      </ReactFlow>
    </div>
  );
}
