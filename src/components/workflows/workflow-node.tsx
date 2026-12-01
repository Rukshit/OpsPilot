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
      ? "border-emerald-500/50 bg-slate-900/95"
      : nodeData.status === "running"
        ? "border-cyan-400/70 bg-slate-900/95 shadow-lg shadow-cyan-500/15"
        : nodeData.status === "waiting_for_approval"
          ? "border-amber-500/60 bg-slate-900/95"
          : nodeData.status === "failed"
            ? "border-red-500/70 bg-red-950/30"
            : "border-slate-700/80 bg-slate-900/90";

  return (
    <div
      className={`w-56 rounded-xl border p-3 text-left shadow-md transition-colors ${borderStyle}`}
    >
      <Handle
        type="target"
        position={Position.Left}
        className="!h-2.5 !w-2.5 !border-slate-700 !bg-slate-400"
      />

      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
          <Icon className="h-3.5 w-3.5 text-blue-400" />
          {NODE_TYPE_LABELS[nodeData.nodeType]}
        </span>
        {nodeData.duration && (
          <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-400">
            <Clock className="h-2.5 w-2.5" />
            {nodeData.duration}
          </span>
        )}
      </div>

      <p className="mt-1.5 font-mono text-xs font-semibold text-white truncate">
        {nodeData.actionName}
      </p>
      <p className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">
        {nodeData.description}
      </p>

      <div className="mt-2.5 flex items-center justify-between">
        <WorkflowStatusBadge status={nodeData.status} />
      </div>

      {nodeData.errorMessage && (
        <div className="mt-2 rounded-md border border-red-500/40 bg-red-950/60 px-2 py-1 text-[10px] text-red-200 line-clamp-2">
          {nodeData.errorMessage}
        </div>
      )}

      <Handle
        type="source"
        position={Position.Right}
        className="!h-2.5 !w-2.5 !border-slate-700 !bg-slate-400"
      />
    </div>
  );
}
