import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { Snapshot } from "../types";
import { compactUsd, usd } from "../lib/format";

export function TrendChart({ snapshots }: { snapshots: Snapshot[] }) {
  if (snapshots.length < 2) {
    return (
      <div className="chart-empty">
        历史趋势会在每次刷新后累积(每分钟最多记一个点)。再刷新几次就会出现曲线。
      </div>
    );
  }

  const data = snapshots.map((s) => ({
    t: s.t,
    total: s.total,
    label: new Date(s.t).toLocaleString("zh-CN", {
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    }),
  }));

  return (
    <ResponsiveContainer width="100%" height={220}>
      <AreaChart data={data} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
        <defs>
          <linearGradient id="g" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#4f8cff" stopOpacity={0.5} />
            <stop offset="100%" stopColor="#4f8cff" stopOpacity={0} />
          </linearGradient>
        </defs>
        <XAxis
          dataKey="label"
          tick={{ fill: "#7a8699", fontSize: 11 }}
          minTickGap={40}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          tickFormatter={(v) => compactUsd(v)}
          tick={{ fill: "#7a8699", fontSize: 11 }}
          width={60}
          axisLine={false}
          tickLine={false}
          domain={["auto", "auto"]}
        />
        <Tooltip
          contentStyle={{
            background: "#161b26",
            border: "1px solid #2a3242",
            borderRadius: 8,
            color: "#e6ebf2",
          }}
          formatter={(v: number) => [usd(v), "总资产"]}
          labelStyle={{ color: "#7a8699" }}
        />
        <Area
          type="monotone"
          dataKey="total"
          stroke="#4f8cff"
          strokeWidth={2}
          fill="url(#g)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}
