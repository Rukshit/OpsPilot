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
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { FailureReasonPoint } from "@/lib/database/analytics";
import { formatINR } from "@/lib/utils";

const BAR_COLORS = [
  "#F16F75",
  "#F2B84B",
  "#3985FF",
  "#65B7FF",
  "#21C78A",
  "#8A9EFF",
  "#64748B",
];

export function FailureChart({
  data,
  title = "Failure Reason Distribution",
  description = "Aggregated failure counts across live database records",
}: {
  data: FailureReasonPoint[];
  title?: string;
  description?: string;
}) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{title}</CardTitle>
        <CardDescription>{description}</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          {data.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[#9AA9BD]">
              No failed transactions in selected range
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                layout="vertical"
                margin={{ top: 4, right: 20, left: 24, bottom: 4 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(101, 146, 214, 0.12)"
                  horizontal={false}
                />
                <XAxis
                  type="number"
                  tick={{ fill: "#9AA9BD", fontSize: 11 }}
                  axisLine={{ stroke: "rgba(101, 146, 214, 0.16)" }}
                  tickLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="reason"
                  width={136}
                  tick={{ fill: "#F4F7FC", fontSize: 10 }}
                  axisLine={false}
                  tickLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151F30",
                    borderColor: "rgba(101, 183, 255, 0.25)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                    color: "#F4F7FC",
                  }}
                  formatter={(value, _name, item) => {
                    const point = item?.payload as FailureReasonPoint | undefined;
                    return [
                      `${value} txns (${point?.percentage ?? 0}% · ${formatINR(point?.amount ?? 0)})`,
                      "Failures",
                    ];
                  }}
                />
                <Bar dataKey="count" radius={[0, 6, 6, 0]} animationDuration={550}>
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
