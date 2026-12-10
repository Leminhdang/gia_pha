"use client";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
export function GenerationChart({
  items,
}: {
  items: { name: string; count: number }[];
}) {
  return (
    <div
      className="chart-wrap"
      aria-label="Biểu đồ phân bố thành viên theo thế hệ"
    >
      <ResponsiveContainer width="100%" height={210}>
        <BarChart
          data={items}
          margin={{ top: 9, bottom: 2, left: -20, right: 9 }}
        >
          <CartesianGrid
            vertical={false}
            stroke="var(--line)"
            strokeDasharray="4 4"
          />
          <XAxis
            dataKey="name"
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted)" }}
          />
          <YAxis
            allowDecimals={false}
            fontSize={12}
            tickLine={false}
            axisLine={false}
            tick={{ fill: "var(--muted)" }}
          />
          <Tooltip
            formatter={(value) => [value, "Thành viên"]}
            cursor={{ fill: "var(--soft)" }}
            contentStyle={{
              background: "var(--paper)",
              border: "1px solid var(--line)",
              borderRadius: 10,
            }}
          />
          <Bar
            dataKey="count"
            fill="var(--green-chart)"
            radius={[5, 5, 0, 0]}
            maxBarSize={46}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
