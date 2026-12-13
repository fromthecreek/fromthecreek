"use client";

import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
} from "recharts";

export function SkillChart({
  data,
  dataKey,
  color = "#249a48",
  invertBetter = false,
}: {
  data: { date: string; value: number | null }[];
  dataKey?: string;
  color?: string;
  invertBetter?: boolean;
}) {
  const cleaned = data.filter((d) => d.value != null);
  if (cleaned.length === 0) {
    return (
      <p className="py-6 text-center text-sm text-ink-700/60">No data yet — log a skill test!</p>
    );
  }
  return (
    <div className="h-44 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={cleaned} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#b4e6c0" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#13622e" />
          <YAxis
            tick={{ fontSize: 11 }}
            stroke="#13622e"
            reversed={invertBetter}
            domain={["auto", "auto"]}
          />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #b4e6c0",
              fontSize: 13,
            }}
          />
          <Line
            type="monotone"
            dataKey={dataKey || "value"}
            stroke={color}
            strokeWidth={3}
            dot={{ r: 4, fill: color }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
