"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { inr } from "@/lib/format";

const axis = {
  stroke: "#B7AE9F",
  fontSize: 10.5,
  tickLine: false,
  axisLine: false,
} as const;

export type Series = { key: string; label: string; color?: string; format?: "currency" | "number" };

const PALETTE = ["#B08D4F", "#16130F", "#D8BE8A", "#8C6C34", "#2F6B54", "#C9B79C", "#8C3B3B", "#6E6459", "#E3D3B4", "#4A4238"];

function ChartTooltip({ active, payload, label, series }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div className="min-w-[150px] rounded-xl border border-line bg-white/95 px-3 py-2 text-xs shadow-lift backdrop-blur">
      <p className="mb-1 text-[10px] font-semibold uppercase tracking-[0.12em] text-muted">{label}</p>
      {payload.map((entry: any, idx: number) => {
        const config = series?.find((s: Series) => s.key === entry.dataKey);
        const value = Number(entry.value);
        return (
          <div key={idx} className="flex items-center justify-between gap-4 py-0.5">
            <span className="flex items-center gap-1.5 text-muted">
              <span className="h-1.5 w-1.5 rounded-full" style={{ background: entry.color ?? entry.stroke }} />
              {config?.label ?? entry.name}
            </span>
            <span className="font-semibold text-ink">
              {entry.name?.toString().includes("₹") || config?.format === "currency" ? inr(value) : value.toLocaleString("en-IN")}
            </span>
          </div>
        );
      })}
    </div>
  );
}

export function TrendChart({
  data,
  xKey,
  series,
  height = 240,
  type = "area",
  showGrid = true,
  yFormatter,
}: {
  data: Record<string, unknown>[];
  xKey: string;
  series: Series[];
  height?: number;
  type?: "area" | "line" | "bar";
  showGrid?: boolean;
  yFormatter?: (v: number) => string;
}) {
  const fmt = yFormatter ?? ((v: number) => (Math.abs(v) >= 1000 ? `${Math.round(v / 1000)}k` : String(v)));
  const grid = showGrid ? <CartesianGrid strokeDasharray="3 6" stroke="#EDE6D9" vertical={false} /> : null;

  if (type === "bar") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <BarChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }} barGap={4}>
          {grid}
          <XAxis dataKey={xKey} {...axis} dy={6} />
          <YAxis {...axis} tickFormatter={fmt} width={48} />
          <Tooltip content={<ChartTooltip series={series} />} cursor={{ fill: "#F7F4EE" }} />
          {series.map((s, i) => (
            <Bar
              key={s.key}
              dataKey={s.key}
              name={s.label}
              fill={s.color ?? PALETTE[i % PALETTE.length]}
              radius={[4, 4, 0, 0]}
              maxBarSize={26}
            />
          ))}
        </BarChart>
      </ResponsiveContainer>
    );
  }

  if (type === "line") {
    return (
      <ResponsiveContainer width="100%" height={height}>
        <LineChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
          {grid}
          <XAxis dataKey={xKey} {...axis} dy={6} />
          <YAxis {...axis} tickFormatter={fmt} width={48} domain={["auto", "auto"]} />
          <Tooltip content={<ChartTooltip series={series} />} />
          {series.map((s, i) => (
            <Line
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={s.color ?? PALETTE[i % PALETTE.length]}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3.5, strokeWidth: 2, stroke: "#fff" }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={height}>
      <AreaChart data={data} margin={{ top: 8, right: 6, left: -18, bottom: 0 }}>
        <defs>
          {series.map((s, i) => {
            const color = s.color ?? PALETTE[i % PALETTE.length];
            return (
              <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={color} stopOpacity={0.28} />
                <stop offset="100%" stopColor={color} stopOpacity={0} />
              </linearGradient>
            );
          })}
        </defs>
        {grid}
        <XAxis dataKey={xKey} {...axis} dy={6} />
        <YAxis {...axis} tickFormatter={fmt} width={48} />
        <Tooltip content={<ChartTooltip series={series} />} />
        {series.map((s, i) => {
          const color = s.color ?? PALETTE[i % PALETTE.length];
          return (
            <Area
              key={s.key}
              type="monotone"
              dataKey={s.key}
              name={s.label}
              stroke={color}
              strokeWidth={2}
              fill={`url(#grad-${s.key})`}
              activeDot={{ r: 3.5, strokeWidth: 2, stroke: "#fff" }}
            />
          );
        })}
      </AreaChart>
    </ResponsiveContainer>
  );
}

export function Donut({
  data,
  height = 220,
  nameKey = "name",
  valueKey = "value",
  centerLabel,
  centerValue,
}: {
  data: Record<string, unknown>[];
  height?: number;
  nameKey?: string;
  valueKey?: string;
  centerLabel?: string;
  centerValue?: string;
}) {
  return (
    <div className="relative" style={{ height }}>
      <ResponsiveContainer width="100%" height="100%">
        <PieChart>
          <Pie data={data} dataKey={valueKey} nameKey={nameKey} innerRadius="62%" outerRadius="88%" paddingAngle={2} stroke="none">
            {data.map((_, i) => (
              <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
            ))}
          </Pie>
          <Tooltip
            formatter={(value: any, name: any) => [inr(Number(value)), String(name)]}
            contentStyle={{ borderRadius: 12, border: "1px solid #E7E0D3", fontSize: 12, boxShadow: "0 18px 50px -20px rgba(22,19,15,0.28)" }}
          />
        </PieChart>
      </ResponsiveContainer>
      {(centerValue || centerLabel) && (
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center">
          <span className="font-display text-xl">{centerValue}</span>
          <span className="text-[10px] uppercase tracking-[0.14em] text-muted">{centerLabel}</span>
        </div>
      )}
    </div>
  );
}

export function Legend({ items }: { items: { label: string; value?: string; color?: string }[] }) {
  return (
    <div className="flex flex-wrap gap-x-4 gap-y-1.5">
      {items.map((item, i) => (
        <div key={i} className="flex items-center gap-1.5 text-[11px]">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: item.color ?? PALETTE[i % PALETTE.length] }} />
          <span className="text-muted">{item.label}</span>
          {item.value && <span className="font-semibold text-ink">{item.value}</span>}
        </div>
      ))}
    </div>
  );
}

export { PALETTE };
