import {
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  IndianRupee,
  GitBranch,
} from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatShortINR } from "@/lib/utils";
import type { DashboardKPIs } from "@/types/opspilot";

export function KpiCards({ kpis }: { kpis: DashboardKPIs }) {
  const cards = [
    {
      title: "Total Transactions",
      value: kpis.totalTransactions.toLocaleString("en-IN"),
      subtext: `Total volume ${formatShortINR(kpis.totalAmount)}`,
      icon: Activity,
      accent: "text-blue-400",
    },
    {
      title: "Successful Payments",
      value: kpis.successfulTransactions.toLocaleString("en-IN"),
      subtext: `${kpis.successPercentage}% success rate`,
      icon: CheckCircle2,
      accent: "text-emerald-400",
    },
    {
      title: "Failed Payments",
      value: kpis.failedTransactions.toLocaleString("en-IN"),
      subtext: `${kpis.failurePercentage}% failure rate`,
      icon: XCircle,
      accent: "text-red-400",
    },
    {
      title: "Pending Settlements",
      value: kpis.pendingTransactions.toLocaleString("en-IN"),
      subtext: "Awaiting gateway confirmation",
      icon: Clock,
      accent: "text-amber-400",
    },
    {
      title: "Processed INR Volume",
      value: formatShortINR(kpis.totalAmount),
      subtext: "Calculated from database records",
      icon: IndianRupee,
      accent: "text-cyan-400",
    },
    {
      title: "AI Workflow Success",
      value: `${kpis.workflowSuccessRate}%`,
      subtext: `${kpis.completedWorkflows} / ${kpis.totalWorkflows} verified runs`,
      icon: GitBranch,
      accent: "text-indigo-400",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <Card key={card.title} className="border-slate-800/80">
            <CardHeader className="flex flex-row items-center justify-between pb-1.5">
              <CardTitle className="text-xs font-medium text-slate-400">
                {card.title}
              </CardTitle>
              <Icon className={`h-4 w-4 ${card.accent}`} />
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight text-white">
                {card.value}
              </div>
              <p className="mt-1 text-[11px] text-slate-400">{card.subtext}</p>
            </CardContent>
          </Card>
        );
      })}
    </div>
  );
}
