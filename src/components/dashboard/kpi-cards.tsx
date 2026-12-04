"use client";

import {
  Activity,
  CheckCircle2,
  XCircle,
  Clock,
  IndianRupee,
  TrendingUp,
} from "lucide-react";
import { CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { InteractiveCard } from "@/components/motion/primitives";
import { formatShortINR } from "@/lib/utils";
import type { DashboardKPIs } from "@/types/opspilot";

export function KpiCards({ kpis }: { kpis: DashboardKPIs }) {
  const cards = [
    {
      title: "Total Transactions",
      value: kpis.totalTransactions.toLocaleString("en-IN"),
      subtext: `Dataset total (${formatShortINR(kpis.totalAmount)})`,
      icon: Activity,
      accent: "text-[#65B7FF]",
      iconBg: "bg-[#3985FF]/15 border-[#3985FF]/30",
    },
    {
      title: "Successful Transactions",
      value: kpis.successfulTransactions.toLocaleString("en-IN"),
      subtext: `${kpis.successPercentage}% settled cleanly`,
      icon: CheckCircle2,
      accent: "text-[#21C78A]",
      iconBg: "bg-[#21C78A]/15 border-[#21C78A]/30",
    },
    {
      title: "Failed Transactions",
      value: kpis.failedTransactions.toLocaleString("en-IN"),
      subtext: `${kpis.failurePercentage}% failure rate`,
      icon: XCircle,
      accent: "text-[#F16F75]",
      iconBg: "bg-[#F16F75]/15 border-[#F16F75]/30",
    },
    {
      title: "Pending Transactions",
      value: kpis.pendingTransactions.toLocaleString("en-IN"),
      subtext: "Awaiting gateway settlement",
      icon: Clock,
      accent: "text-[#F2B84B]",
      iconBg: "bg-[#F2B84B]/15 border-[#F2B84B]/30",
    },
    {
      title: "Total Payment Volume",
      value: formatShortINR(kpis.totalAmount),
      subtext: "Calculated from PostgreSQL",
      icon: IndianRupee,
      accent: "text-[#65B7FF]",
      iconBg: "bg-[#65B7FF]/15 border-[#65B7FF]/30",
    },
    {
      title: "Success Rate",
      value: `${kpis.successPercentage}%`,
      subtext: `${kpis.completedWorkflows}/${kpis.totalWorkflows} AI workflows verified`,
      icon: TrendingUp,
      accent: "text-[#21C78A]",
      iconBg: "bg-[#21C78A]/15 border-[#21C78A]/30",
    },
  ];

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
      {cards.map((card) => {
        const Icon = card.icon;
        return (
          <InteractiveCard key={card.title}>
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-xs font-medium text-[#9AA9BD]">
                {card.title}
              </CardTitle>
              <div
                className={`flex h-7 w-7 items-center justify-center rounded-lg border ${card.iconBg}`}
              >
                <Icon className={`h-3.5 w-3.5 ${card.accent}`} />
              </div>
            </CardHeader>
            <CardContent>
              <div className="text-2xl font-semibold tracking-tight text-[#F4F7FC] tabular-nums">
                {card.value}
              </div>
              <p className="mt-1 text-[11px] text-[#9AA9BD]">{card.subtext}</p>
            </CardContent>
          </InteractiveCard>
        );
      })}
    </div>
  );
}
