"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, RefreshCw, ArrowUpRight, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { KpiCards } from "@/components/dashboard/kpi-cards";
import { VolumeChart } from "@/components/dashboard/volume-chart";
import { FailureChart } from "@/components/dashboard/failure-chart";
import { RevealSection } from "@/components/motion/primitives";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/select";
import {
  TransactionStatusBadge,
  WorkflowStatusBadge,
} from "@/components/shared/status-badge";
import { formatINR } from "@/lib/utils";
import type {
  DashboardKPIs,
  Transaction,
  WorkflowRecord,
} from "@/types/opspilot";
import type {
  FailureReasonPoint,
  VolumeSeriesPoint,
} from "@/lib/database/analytics";

interface DashboardResponseData {
  kpis: DashboardKPIs;
  volumeSeries: VolumeSeriesPoint[];
  failureDistribution: FailureReasonPoint[];
  recentTransactions: Transaction[];
  recentWorkflows: WorkflowRecord[];
}

export default function OverviewPage() {
  const [range, setRange] = useState<
    "all" | "today" | "this_week" | "this_month"
  >("all");
  const [data, setData] = useState<DashboardResponseData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadOverviewData = useCallback(async (selectedRange: typeof range) => {
    try {
      const res = await fetch(`/api/dashboard?range=${selectedRange}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Unable to load dashboard analytics");
        setData(null);
        return;
      }
      setError(null);
      setData(json.data);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard data"
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetch(`/api/dashboard?range=${range}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error ?? "Unable to load dashboard analytics");
          setData(null);
        } else {
          setError(null);
          setData(json.data);
        }
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load dashboard data"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [range]);

  const fetchDashboard = () => {
    setLoading(true);
    void loadOverviewData(range);
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Operations Overview"
        description="Real-time payment telemetry, failure distribution, and verified AI workflow activity computed from PostgreSQL."
        actions={
          <>
            <Select
              value={range}
              onChange={(e) =>
                setRange(
                  e.target.value as "all" | "today" | "this_week" | "this_month"
                )
              }
              className="w-36"
              aria-label="Dashboard date range"
            >
              <option value="all">Last 30 Days</option>
              <option value="today">Today</option>
              <option value="this_week">This Week</option>
              <option value="this_month">This Month</option>
            </Select>
            <Button
              variant="outline"
              size="sm"
              onClick={fetchDashboard}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Link href="/command-center">
              <Button size="sm">
                <Sparkles className="h-3.5 w-3.5" />
                Open AI Command Center
              </Button>
            </Link>
          </>
        }
      />

      {error && (
        <div className="rounded-xl border border-[#F16F75]/35 bg-[#F16F75]/10 p-4 text-xs text-[#F16F75]">
          {error}
        </div>
      )}

      {loading && !data ? (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, idx) => (
            <div
              key={idx}
              className="h-28 animate-pulse rounded-2xl border border-[#6592D6]/15 bg-[#101725]"
            />
          ))}
        </div>
      ) : data ? (
        <>
          <KpiCards kpis={data.kpis} />

          <RevealSection delay={0.05}>
            <div className="grid gap-5 lg:grid-cols-2">
              <VolumeChart data={data.volumeSeries} />
              <FailureChart data={data.failureDistribution} />
            </div>
          </RevealSection>

          <RevealSection delay={0.08}>
            <div className="grid gap-5 xl:grid-cols-2">
              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Recent Transactions</CardTitle>
                    <CardDescription>
                      Latest payment records in selected range
                    </CardDescription>
                  </div>
                  <Link
                    href="/transactions"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#65B7FF] hover:text-[#3985FF]"
                  >
                    View all <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </CardHeader>
                <CardContent className="p-0">
                  {data.recentTransactions.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#9AA9BD]">
                      No transactions found.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Reference</TableHead>
                          <TableHead>Method</TableHead>
                          <TableHead>Amount</TableHead>
                          <TableHead>Status</TableHead>
                          <TableHead>Failure Reason</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.recentTransactions.map((tx) => (
                          <TableRow key={tx.id}>
                            <TableCell className="font-mono text-[11px] text-[#65B7FF]">
                              {tx.transaction_reference}
                            </TableCell>
                            <TableCell className="uppercase text-[#9AA9BD]">
                              {tx.payment_method}
                            </TableCell>
                            <TableCell className="font-semibold text-[#F4F7FC] tabular-nums">
                              {formatINR(tx.amount)}
                            </TableCell>
                            <TableCell>
                              <TransactionStatusBadge status={tx.status} />
                            </TableCell>
                            <TableCell className="font-mono text-[11px] text-[#9AA9BD]">
                              {tx.failure_reason ?? "—"}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>

              <Card>
                <CardHeader className="flex flex-row items-center justify-between">
                  <div>
                    <CardTitle>Workflow Activity Summary</CardTitle>
                    <CardDescription>
                      {data.kpis.completedWorkflows} of {data.kpis.totalWorkflows}{" "}
                      persisted runs verified ({data.kpis.workflowSuccessRate}%)
                    </CardDescription>
                  </div>
                  <Link
                    href="/workflows"
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#65B7FF] hover:text-[#3985FF]"
                  >
                    History <ArrowUpRight className="h-3.5 w-3.5" />
                  </Link>
                </CardHeader>
                <CardContent className="p-0">
                  {data.recentWorkflows.length === 0 ? (
                    <p className="py-8 text-center text-xs text-[#9AA9BD]">
                      No workflows executed yet. Run a command in the AI Command
                      Center.
                    </p>
                  ) : (
                    <Table>
                      <TableHeader>
                        <TableRow>
                          <TableHead>Instruction</TableHead>
                          <TableHead>Intent</TableHead>
                          <TableHead>Status</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {data.recentWorkflows.map((wf) => (
                          <TableRow key={wf.id}>
                            <TableCell className="max-w-[230px] truncate">
                              <Link
                                href={`/workflows/${wf.id}`}
                                className="inline-flex items-center gap-1.5 text-[#F4F7FC] hover:text-[#65B7FF]"
                              >
                                <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[#3985FF]" />
                                <span className="truncate">
                                  {wf.original_instruction}
                                </span>
                              </Link>
                            </TableCell>
                            <TableCell className="font-mono text-[11px] text-[#9AA9BD]">
                              {wf.intent}
                            </TableCell>
                            <TableCell>
                              <WorkflowStatusBadge status={wf.status} />
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  )}
                </CardContent>
              </Card>
            </div>
          </RevealSection>
        </>
      ) : null}
    </div>
  );
}
