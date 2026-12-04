"use client";

import { Handle, Position, type NodeProps } from "@xyflow/react";
import {
  Play,
  Database,
  Filter,
  BarChart3,
  FileSpreadsheet,
  ShieldAlert,
  Zap,
  CheckCircle2,
  Flag,
  Clock,
} from "lucide-react";
import { WorkflowStatusBadge } from "@/components/shared/status-badge";
import type { WorkflowNodeData } from "@/components/workflows/graph-builder";
import type { WorkflowNodeType } from "@/types/opspilot";

const NODE_ICONS: Record<WorkflowNodeType, typeof Play> = {
  start: Play,
  fetch_data: Database,
  filter_data: Filter,
  analyze_data: BarChart3,
  generate_report: FileSpreadsheet,
  approval: ShieldAlert,
  execute: Zap,
  verify: CheckCircle2,
  end: Flag,
};

const NODE_TYPE_LABELS: Record<WorkflowNodeType, string> = {
  start: "Start",
  fetch_data: "Fetch Data",
  filter_data: "Filter Data",
  analyze_data: "Analyze Data",
  generate_report: "Generate Report",
  approval: "Approval",
  execute: "Execute",
  verify: "Verify",
  end: "End",
};

export function WorkflowNode({ data }: NodeProps) {
  const nodeData = data as WorkflowNodeData;
  const Icon = NODE_ICONS[nodeData.nodeType] ?? Zap;

  const borderStyle =
    nodeData.status === "completed"
      ? "border-[#21C78A]/45 bg-[#101725]/95 shadow-[0_8px_24px_-12px_rgba(33,199,138,0.35)]"
      : nodeData.status === "running"
        ? "border-[#65B7FF]/70 bg-[#151F30]/95 shadow-[0_8px_28px_-10px_rgba(57,133,255,0.45)]"
        : nodeData.status === "waiting_for_approval"
          ? "border-[#F2B84B]/60 bg-[#151F30]/95"
          : nodeData.status === "failed"
            ? "border-[#F16F75]/70 bg-[#1d1219]/95"
            : "border-[#6592D6]/20 bg-[#101725]/90";

  return (
    <div
      className={`w-58 rounded-2xl border p-3.5 text-left transition-all duration-200 ${borderStyle}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-[#6592D6]/50 !bg-[#65B7FF]"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9AA9BD]">
          <Icon className="h-3.5 w-3.5 text-[#65B7FF]" />
          {NODE_TYPE_LABELS[nodeData.nodeType]}
        </span>
        {nodeData.duration && (
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-[#9AA9BD] tabular-nums">
            <Clock className="h-2.5 w-2.5" />
            {nodeData.duration}
          </span>
        )}
      </div>

      <p className="mt-1.5 truncate font-mono text-xs font-semibold text-[#F4F7FC]">
        {nodeData.actionName}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#9AA9BD]">
        {nodeData.description}
      </p>

      <div className="mt-2.5 flex items-center justify-between">
        <WorkflowStatusBadge status={nodeData.status} />
      </div>

      {nodeData.errorMessage && (
        <div className="mt-2 rounded-lg border border-[#F16F75]/40 bg-[#F16F75]/12 px-2 py-1 text-[10px] text-[#F16F75] line-clamp-2">
          {nodeData.errorMessage}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-[#6592D6]/50 !bg-[#65B7FF]"
      />
    </div>
  );
}
