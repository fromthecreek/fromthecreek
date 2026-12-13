"use client";

import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";

export function GameChart({
  data,
}: {
  data: { date: string; goals: number; assists: number; shots: number }[];
}) {
  if (data.length === 0) {
    return <p className="py-6 text-center text-sm text-ink-700/60">Log a game to see trends.</p>;
  }
  return (
    <div className="h-48 w-full">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#b4e6c0" />
          <XAxis dataKey="date" tick={{ fontSize: 11 }} stroke="#13622e" />
          <YAxis allowDecimals={false} tick={{ fontSize: 11 }} stroke="#13622e" />
          <Tooltip
            contentStyle={{
              borderRadius: 12,
              border: "1px solid #b4e6c0",
              fontSize: 13,
            }}
          />
          <Legend />
          <Bar dataKey="goals" fill="#249a48" radius={[6, 6, 0, 0]} />
          <Bar dataKey="assists" fill="#2aa9e0" radius={[6, 6, 0, 0]} />
          <Bar dataKey="shots" fill="#f5a623" radius={[6, 6, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
