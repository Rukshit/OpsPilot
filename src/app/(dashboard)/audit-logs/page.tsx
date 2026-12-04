"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Search,
  RefreshCw,
  ChevronDown,
  ChevronRight,
  ScrollText,
  Clock,
} from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { RevealSection } from "@/components/motion/primitives";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { AuditOutcomeBadge, RoleBadge } from "@/components/shared/status-badge";
import type { AuditLogRecord } from "@/types/opspilot";

const OUTCOME_DOT: Record<string, string> = {
  success: "bg-[#21C78A] shadow-[0_0_8px_rgba(33,199,138,0.65)]",
  failure: "bg-[#F16F75] shadow-[0_0_8px_rgba(241,111,117,0.65)]",
  denied: "bg-[#F16F75] shadow-[0_0_8px_rgba(241,111,117,0.65)]",
  pending: "bg-[#F2B84B] shadow-[0_0_8px_rgba(242,184,75,0.65)]",
};

export default function AuditLogsPage() {
  const [logs, setLogs] = useState<AuditLogRecord[]>([]);
  const [search, setSearch] = useState("");
  const [outcome, setOutcome] = useState("");
  const [action, setAction] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams();
    if (search.trim()) params.set("search", search.trim());
    if (outcome) params.set("outcome", outcome);
    if (action.trim()) params.set("action", action.trim());
    return params.toString();
  }, [search, outcome, action]);

  useEffect(() => {
    let active = true;
    fetch(`/api/audit-logs?${buildQuery()}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error ?? "Failed to load audit logs");
          return;
        }
        setError(null);
        setLogs(json.data ?? []);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load audit logs"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildQuery]);

  const loadLogs = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/audit-logs?${buildQuery()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to load audit logs");
        return;
      }
      setLogs(json.data ?? []);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load audit logs"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit Logs"
        description="Server-written, tamper-resistant timeline of intents, RBAC checks, approvals, actions, and PostgreSQL verifications."
        actions={
          <div className="flex items-center gap-2">
            <span className="hidden rounded-lg border border-slate-700/60 bg-[#101725] px-2.5 py-1.5 text-[11px] font-medium text-[#9AA9BD] sm:inline-flex tabular-nums">
              {logs.length} events
            </span>
            <Button
              variant="outline"
              size="sm"
              onClick={loadLogs}
              disabled={loading}
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
          </div>
        }
      />

      <RevealSection delay={0.03}>
        <Card>
          <CardContent className="p-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <div className="relative">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#9AA9BD]" />
                <Input
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search resource or action..."
                  className="pl-9"
                />
              </div>
              <Input
                value={action}
                onChange={(e) => setAction(e.target.value)}
                placeholder="Filter by action name..."
              />
              <Select
                value={outcome}
                onChange={(e) => setOutcome(e.target.value)}
                aria-label="Filter by outcome"
              >
                <option value="">All Outcomes</option>
                <option value="success">Success</option>
                <option value="failure">Failure</option>
                <option value="denied">Denied</option>
                <option value="pending">Pending</option>
              </Select>
            </div>
          </CardContent>
        </Card>
      </RevealSection>

      {error && (
        <div className="rounded-xl border border-[#F16F75]/35 bg-[#F16F75]/10 p-4 text-xs text-[#F16F75]">
          {error}
        </div>
      )}

      <RevealSection delay={0.07}>
        <Card>
          <CardContent className="p-5">
            {loading && logs.length === 0 ? (
              <div className="py-12 text-center text-xs text-[#9AA9BD]">
                Loading audit timeline...
              </div>
            ) : logs.length === 0 ? (
              <div className="flex flex-col items-center justify-center py-12 text-center">
                <ScrollText className="h-7 w-7 text-[#9AA9BD]" />
                <p className="mt-3 text-sm font-medium text-[#F4F7FC]">
                  No audit records found
                </p>
                <p className="mt-1 text-xs text-[#9AA9BD]">
                  Adjust your filters or run a workflow in Command Center.
                </p>
              </div>
            ) : (
              <div className="relative space-y-3 pl-6 before:absolute before:bottom-3 before:left-[9px] before:top-3 before:w-px before:bg-slate-800">
                {logs.map((log) => {
                  const isOpen = expandedId === log.id;
                  const dotClass =
                    OUTCOME_DOT[log.outcome] ?? "bg-[#3985FF]";

                  return (
                    <div
                      key={log.id}
                      className="relative rounded-xl border border-slate-800/80 bg-[#080B12]/70 transition-colors hover:border-[#3985FF]/35"
                    >
                      <span
                        aria-hidden="true"
                        className={`absolute -left-[20px] top-4 h-2.5 w-2.5 rounded-full ring-4 ring-[#101725] ${dotClass}`}
                      />

                      <button
                        type="button"
                        onClick={() => setExpandedId(isOpen ? null : log.id)}
                        className="flex w-full flex-col gap-2.5 px-4 py-3 text-left sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="flex min-w-0 items-start gap-2.5 sm:items-center">
                          <span className="mt-0.5 text-[#9AA9BD] sm:mt-0">
                            {isOpen ? (
                              <ChevronDown className="h-4 w-4" />
                            ) : (
                              <ChevronRight className="h-4 w-4" />
                            )}
                          </span>
                          <div className="min-w-0 space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="rounded-md border border-[#3985FF]/30 bg-[#3985FF]/10 px-2 py-0.5 font-mono text-[11px] font-medium text-[#65B7FF]">
                                {log.action}
                              </span>
                              <span className="font-mono text-[11px] text-[#9AA9BD]">
                                {log.resource_type}:{log.resource_id.slice(0, 14)}
                              </span>
                              <AuditOutcomeBadge outcome={log.outcome} />
                            </div>
                            <div className="flex flex-wrap items-center gap-2 text-xs text-[#9AA9BD]">
                              <span className="text-[#F4F7FC]">
                                {log.profile?.email ?? log.user_id.slice(0, 8)}
                              </span>
                              {log.profile?.role && (
                                <RoleBadge role={log.profile.role} />
                              )}
                            </div>
                          </div>
                        </div>

                        <div className="flex shrink-0 items-center gap-1.5 pl-6 text-[11px] text-[#9AA9BD] sm:pl-0 tabular-nums">
                          <Clock className="h-3 w-3" />
                          {new Date(log.created_at).toLocaleString("en-IN")}
                        </div>
                      </button>

                      {isOpen && (
                        <div className="border-t border-slate-800/70 bg-[#101725]/65 px-4 py-3">
                          <p className="mb-1.5 text-[10px] font-semibold uppercase tracking-wider text-[#9AA9BD]">
                            Event Metadata Payload
                          </p>
                          <pre className="overflow-x-auto rounded-lg border border-slate-800/80 bg-[#080B12] p-3 font-mono text-[11px] text-[#F4F7FC]">
                            {JSON.stringify(log.metadata, null, 2)}
                          </pre>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </RevealSection>
    </div>
  );
}
