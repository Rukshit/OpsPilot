"use client";

import { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, RefreshCw, ChevronLeft, ChevronRight, X } from "lucide-react";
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
import { TransactionStatusBadge } from "@/components/shared/status-badge";
import { formatINR } from "@/lib/utils";
import type { Transaction } from "@/types/opspilot";

function TransactionsContent() {
  const searchParams = useSearchParams();
  const [search, setSearch] = useState(searchParams.get("search") ?? "");
  const [status, setStatus] = useState("");
  const [method, setMethod] = useState("");
  const [dateRange, setDateRange] = useState("all");
  const [minAmount, setMinAmount] = useState("");
  const [page, setPage] = useState(1);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null);

  const limit = 20;

  const buildQuery = useCallback(() => {
    const params = new URLSearchParams({
      page: String(page),
      limit: String(limit),
      dateRange,
    });
    if (status) params.set("status", status);
    if (method) params.set("method", method);
    if (minAmount) params.set("minAmount", minAmount);
    if (search.trim()) params.set("search", search.trim());
    return params.toString();
  }, [page, status, method, dateRange, minAmount, search]);

  useEffect(() => {
    let active = true;
    fetch(`/api/transactions?${buildQuery()}`, { cache: "no-store" })
      .then(async (res) => ({ ok: res.ok, json: await res.json() }))
      .then(({ ok, json }) => {
        if (!active) return;
        if (!ok) {
          setError(json.error ?? "Failed to load transactions");
          return;
        }
        setError(null);
        setTransactions(json.data ?? []);
        setTotal(json.total ?? 0);
      })
      .catch((err) => {
        if (!active) return;
        setError(
          err instanceof Error ? err.message : "Failed to load transactions"
        );
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [buildQuery]);

  const loadTransactions = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/transactions?${buildQuery()}`, {
        cache: "no-store",
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error ?? "Failed to load transactions");
        return;
      }
      setTransactions(json.data ?? []);
      setTotal(json.total ?? 0);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load transactions"
      );
    } finally {
      setLoading(false);
    }
  };

  const totalPages = Math.max(1, Math.ceil(total / limit));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Transactions"
        description="Inspect live INR payment records, failure reasons, and retry eligibility across channels."
        actions={
          <Button
            variant="outline"
            size="sm"
            onClick={loadTransactions}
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
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
            <div className="relative lg:col-span-2">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <Input
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Search reference, customer, or failure reason..."
                className="pl-9"
              />
            </div>

            <Select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
            >
              <option value="">All Statuses</option>
              <option value="success">Success</option>
              <option value="failed">Failed</option>
              <option value="pending">Pending</option>
            </Select>

            <Select
              value={method}
              onChange={(e) => {
                setMethod(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by payment method"
            >
              <option value="">All Methods</option>
              <option value="upi">UPI</option>
              <option value="card">Card</option>
              <option value="netbanking">Netbanking</option>
              <option value="wallet">Wallet</option>
            </Select>

            <div className="flex gap-2">
              <Select
                value={dateRange}
                onChange={(e) => {
                  setDateRange(e.target.value);
                  setPage(1);
                }}
                aria-label="Filter by date range"
              >
                <option value="all">All Dates</option>
                <option value="today">Today</option>
                <option value="this_week">This Week</option>
                <option value="this_month">This Month</option>
              </Select>
              <Input
                type="number"
                value={minAmount}
                onChange={(e) => {
                  setMinAmount(e.target.value);
                  setPage(1);
                }}
                placeholder="Min ₹"
                className="w-24"
                aria-label="Minimum INR amount"
              />
            </div>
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
                <TableHead>Reference</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Amount (INR)</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Failure Reason</TableHead>
                <TableHead>Retries</TableHead>
                <TableHead>Timestamp</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {loading && transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-slate-400">
                    Loading transactions...
                  </TableCell>
                </TableRow>
              ) : transactions.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={8} className="py-10 text-center text-slate-400">
                    No matching transactions found.
                  </TableCell>
                </TableRow>
              ) : (
                transactions.map((tx) => (
                  <TableRow
                    key={tx.id}
                    onClick={() => setSelectedTx(tx)}
                    className="cursor-pointer"
                  >
                    <TableCell className="font-mono text-[11px] font-medium text-blue-300">
                      {tx.transaction_reference}
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-slate-400">
                      {tx.customer_reference}
                    </TableCell>
                    <TableCell className="uppercase text-slate-300">
                      {tx.payment_method}
                    </TableCell>
                    <TableCell className="font-semibold text-white">
                      {formatINR(tx.amount)}
                    </TableCell>
                    <TableCell>
                      <TransactionStatusBadge status={tx.status} />
                    </TableCell>
                    <TableCell className="font-mono text-[11px] text-slate-400">
                      {tx.failure_reason ?? "—"}
                    </TableCell>
                    <TableCell className="text-slate-300">{tx.retry_count}</TableCell>
                    <TableCell className="text-[11px] text-slate-400">
                      {new Date(tx.created_at).toLocaleString("en-IN")}
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>

          <div className="flex items-center justify-between border-t border-slate-800/80 px-4 py-3 text-xs text-slate-400">
            <span>
              Showing {transactions.length} of {total} records (Page {page} of{" "}
              {totalPages})
            </span>
            <div className="flex items-center gap-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                disabled={page <= 1}
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                Prev
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                disabled={page >= totalPages}
              >
                Next
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          </div>
        </CardContent>
      </Card>

      {selectedTx && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/60 backdrop-blur-xs">
          <div className="h-full w-full max-w-md overflow-y-auto border-l border-slate-800 bg-[#0b1120] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs text-slate-400">Transaction Detail</p>
                <h2 className="font-mono text-base font-semibold text-white">
                  {selectedTx.transaction_reference}
                </h2>
              </div>
              <Button
                variant="ghost"
                size="icon"
                onClick={() => setSelectedTx(null)}
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
            <dl className="mt-5 space-y-3 text-xs">
              <div className="flex justify-between">
                <dt className="text-slate-400">Amount</dt>
                <dd className="font-semibold text-white">
                  {formatINR(selectedTx.amount)} ({selectedTx.currency})
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Status</dt>
                <dd>
                  <TransactionStatusBadge status={selectedTx.status} />
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Customer</dt>
                <dd className="font-mono text-slate-200">
                  {selectedTx.customer_reference}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Payment Method</dt>
                <dd className="uppercase text-slate-200">
                  {selectedTx.payment_method}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Failure Reason</dt>
                <dd className="font-mono text-slate-200">
                  {selectedTx.failure_reason ?? "None"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Retry Count</dt>
                <dd className="text-slate-200">{selectedTx.retry_count}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Last Retry</dt>
                <dd className="text-slate-200">
                  {selectedTx.last_retry_at
                    ? new Date(selectedTx.last_retry_at).toLocaleString("en-IN")
                    : "Never"}
                </dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-slate-400">Created At</dt>
                <dd className="text-slate-200">
                  {new Date(selectedTx.created_at).toLocaleString("en-IN")}
                </dd>
              </div>
            </dl>
          </div>
        </div>
      )}
    </div>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <div className="py-10 text-center text-xs text-slate-400">
          Loading transactions...
        </div>
      }
    >
      <TransactionsContent />
    </Suspense>
  );
}
