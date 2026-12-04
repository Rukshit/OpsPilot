"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { RefreshCw, ArrowUpRight } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { WorkflowStatusBadge } from "@/components/shared/status-badge";
import type { WorkflowRecord } from "@/types/opspilot";

export default function WorkflowsPage() {
  const [workflows, setWorkflows] = useState<WorkflowRecord[]>([]);
  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    if (status) params.set("status", status);

    fetch(`/api/workflows?${params.toString()}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error ?? "Failed to load workflows");
          return;
        }
        setError(null);
        setWorkflows(json.data ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load workflows"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [status]);

  const loadWorkflows = useCallback(async () => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    if (status) params.set("status", status);

    try {
      const res = await fetch(`/api/workflows?${params.toString()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to load workflows");
        return;
      }
      setWorkflows(json.data ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load workflows"
      );
    } finally {
      setLoading(false);
    }
  }, [status]);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Workflow History"
        description="Persisted intent-based workflow executions, step telemetry, and independent verification results."
        actions={
          <>
            <Select
              value={status}
              onChange={(e) => setStatus(e.target.value)}
              className="w-44"
              aria-label="Filter workflow status"
            >
              <option value="">All Statuses</option>
              <option value="completed">Completed</option>
              <option value="waiting_for_approval">Waiting for Approval</option>
              <option value="running">Running</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
              <option value="cancelled">Cancelled</option>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={loadWorkflows}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </>
        }
      />

      {error && (
        <div className="rounded-xl border border-[#F16F75]/40 bg-[#F16F75]/10 p-4 text-xs text-[#F16F75]">
          {error}
        </div>
      )}

      <Card>
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Instruction</TableHead>
                <TableHead>Intent</TableHead>
                <TableHead>Planner Source</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Created</TableHead>
                <TableHead className="text-right">Inspect</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && workflows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-[#9AA9BD]"
                  >
                    Loading workflows...
                  </TableCell>
                </TableRow>
              ) : workflows.length === 0 ? (
                <TableRow>
                  <TableCell
                    colSpan={6}
                    className="py-10 text-center text-[#9AA9BD]"
                  >
                    No persisted workflows found. Run a command in AI Command
                    Center.
                  </TableCell>
                </TableRow>
              ) : (
                workflows.map((wf) => (
                  <TableRow key={wf.id}>
                    <TableCell className="max-w-md truncate font-medium text-[#F4F7FC]">
                      {wf.original_instruction}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-[#9AA9BD]">
                      {wf.intent}
                    </TableCell>
                    <TableCell>
                      <Badge
                        variant={
                          wf.ai_source === "gemini" ? "default" : "warning"
                        }
                      >
                        {wf.ai_source === "gemini"
                          ? "Gemini AI"
                          : "Demo Fallback"}
                      </Badge>
                    </TableCell>
                    <TableCell>
                      <WorkflowStatusBadge status={wf.status} />
                    </TableCell>
                    <TableCell className="text-[11px] text-[#9AA9BD] tabular-nums">
                      {new Date(wf.created_at).toLocaleString("en-IN")}
                    </TableCell>
                    <TableCell className="text-right">
                      <Link
                        href={`/workflows/${wf.id}`}
                        className="inline-flex items-center gap-1 text-xs font-medium text-[#65B7FF] hover:text-[#3985FF]"
                      >
                        Open DAG <ArrowUpRight className="h-3.5 w-3.5" />
                      </Link>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
