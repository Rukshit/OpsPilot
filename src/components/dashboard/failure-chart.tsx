"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Cell,
} from "recharts";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { FailureReasonPoint } from "@/lib/database/analytics";
import { formatINR } from "@/lib/utils";

const BAR_COLORS = [
  "#ef4444",
  "#f97316",
  "#f59e0b",
  "#eab308",
  "#ec4899",
  "#8b5cf6",
  "#64748b",
];

export function FailureChart({
  data,
  title = "Failure Reason Distribution",
  description = "Aggregated failure counts across database records",
}: {
  data: FailureReasonPoint[];
  title?: string;
  description?: string;
}) {
  return (
    <Card className="border-slate-800/80">
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          {data.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-slate-500">
              No failed transactions in selected range
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 24, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" horizontal={false} />
                <XAxis
                  type="number"
                  tick={{ fill: "#94a3b8", fontSize: 11 }}
                  axisLine={{ stroke: "#1e293b" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="reason"
                  width={132}
                  tick={{ fill: "#cbd5e1", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#0f172a",
                    borderColor: "#1e293b",
                    borderRadius: "0.5rem",
                    fontSize: "12px",
                    color: "#f8fafc",
                  }}
                  formatter={(value, _name, item) => {
                    const point = item?.payload as FailureReasonPoint | undefined;
                    return [
                      `${value} txns (${point?.percentage ?? 0}% · ${formatINR(point?.amount ?? 0)})`,
                      "Failures",
                    ];
                  }}
                />
                <Bar dataKey="count" radius={[0, 4, 4, 0]}>
                  {data.map((entry, idx) => (
                    <Cell
                      key={entry.reason}
                      fill={BAR_COLORS[idx % BAR_COLORS.length]}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
