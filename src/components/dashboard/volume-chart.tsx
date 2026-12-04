"use client";

import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import type { VolumeSeriesPoint } from "@/lib/database/analytics";

export function VolumeChart({ data }: { data: VolumeSeriesPoint[] }) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>Transaction Activity Trend</CardTitle>
        <CardDescription>
          Daily breakdown of successful, pending, and failed INR transactions
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="h-64 w-full">
          {data.length === 0 ? (
            <div className="flex h-full items-center justify-center text-xs text-[#9AA9BD]">
              No transaction activity in selected range
            </div>
          ) : (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={data}
                margin={{ top: 8, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  stroke="rgba(101, 146, 214, 0.12)"
                  vertical={false}
                />
                <XAxis
                  dataKey="date"
                  tick={{ fill: "#9AA9BD", fontSize: 11 }}
                  tickLine={false}
                  axisLine={{ stroke: "rgba(101, 146, 214, 0.16)" }}
                  tickFormatter={(v: string) => v.slice(5)}
                />
                <YAxis
                  tick={{ fill: "#9AA9BD", fontSize: 11 }}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: "#151F30",
                    borderColor: "rgba(101, 183, 255, 0.25)",
                    borderRadius: "0.75rem",
                    fontSize: "12px",
                    color: "#F4F7FC",
                  }}
                />
                <Legend wrapperStyle={{ fontSize: "11px", color: "#9AA9BD" }} />
                <Bar
                  dataKey="success"
                  name="Success"
                  stackId="a"
                  fill="#21C78A"
                  animationDuration={550}
                />
                <Bar
                  dataKey="pending"
                  name="Pending"
                  stackId="a"
                  fill="#F2B84B"
                  animationDuration={550}
                />
                <Bar
                  dataKey="failed"
                  name="Failed"
                  stackId="a"
                  fill="#F16F75"
                  radius={[4, 4, 0, 0]}
                  animationDuration={550}
                />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </CardContent>
    </Card>
  );
}
