"use client";

import { Fragment, useCallback, useEffect, useState } from "react";
import { Search, RefreshCw, ChevronDown, ChevronRight } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { Card, CardContent } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { AuditOutcomeBadge, RoleBadge } from "@/components/shared/status-badge";
import type { AuditLogRecord } from "@/types/opspilot";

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
        description="Server-written, tamper-resistant trail of intents, permissions, approvals, actions, and verifications."
        actions={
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
        }
      />

      <Card className="border-slate-800/80">
        <CardContent className="p-4">
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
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

      {error && (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-xs text-red-300">
          {error}
        </div>
      )}

      <Card className="border-slate-800/80">
        <CardContent className="p-0">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead className="w-8"></TableHead>
                <TableHead>Timestamp</TableHead>
                <TableHead>Actor</TableHead>
                <TableHead>Action</TableHead>
                <TableHead>Resource</TableHead>
                <TableHead>Outcome</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-slate-400">
                    Loading audit logs...
                  </TableCell>
                </TableRow>
              ) : logs.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="py-10 text-center text-slate-400">
                    No audit records found.
                  </TableCell>
                </TableRow>
              ) : (
                logs.map((log) => {
                  const isOpen = expandedId === log.id;
                  return (
                    <Fragment key={log.id}>
                      <TableRow
                        className="cursor-pointer"
                        onClick={() => setExpandedId(isOpen ? null : log.id)}
                      >
                        <TableCell>
                          {isOpen ? (
                            <ChevronDown className="h-3.5 w-3.5 text-slate-400" />
                          ) : (
                            <ChevronRight className="h-3.5 w-3.5 text-slate-400" />
                          )}
                        </TableCell>
                        <TableCell className="text-[11px] text-slate-400">
                          {new Date(log.created_at).toLocaleString("en-IN")}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-2">
                            <span className="text-xs text-slate-200">
                              {log.profile?.email ?? log.user_id.slice(0, 8)}
                            </span>
                            {log.profile?.role && (
                              <RoleBadge role={log.profile.role} />
                            )}
                          </div>
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-blue-300">
                          {log.action}
                        </TableCell>
                        <TableCell className="font-mono text-[11px] text-slate-300">
                          {log.resource_type}:{log.resource_id.slice(0, 14)}
                        </TableCell>
                        <TableCell>
                          <AuditOutcomeBadge outcome={log.outcome} />
                        </TableCell>
                      </TableRow>
                      {isOpen && (
                        <TableRow key={`${log.id}-meta`}>
                          <TableCell colSpan={6} className="bg-slate-950/80 p-4">
                            <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/80 p-3 font-mono text-[11px] text-slate-300">
                              {JSON.stringify(log.metadata, null, 2)}
                            </pre>
                          </TableCell>
                        </TableRow>
                      )}
                    </Fragment>
                  );
                })
              )}
            </TableBody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
