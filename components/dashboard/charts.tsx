"use client";

import * as React from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR } from "@/lib/utils";
import { BarChart3, PieChart as PieIcon, Boxes } from "lucide-react";

// Pleasant, dark/light-friendly palette for chart series.
const PALETTE = [
  "#6366f1", // indigo (primary-ish)
  "#22c55e", // green
  "#f59e0b", // amber
  "#06b6d4", // cyan
  "#ec4899", // pink
  "#8b5cf6", // violet
  "#14b8a6", // teal
  "#ef4444", // red
];

const GRID = "hsl(var(--border))";
const AXIS = "hsl(var(--muted-foreground))";

function ChartTooltip({
  active,
  payload,
  label,
  valueFormatter,
}: {
  active?: boolean;
  payload?: any[];
  label?: React.ReactNode;
  valueFormatter?: (v: number) => string;
}) {
  if (!active || !payload?.length) return null;
  return (
    <div className="rounded-lg border bg-popover px-3 py-2 text-xs shadow-md">
      {label != null && label !== "" && (
        <div className="mb-1 font-medium text-foreground">{label}</div>
      )}
      <div className="space-y-0.5">
        {payload.map((p, i) => (
          <div key={i} className="flex items-center gap-2 text-muted-foreground">
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: p.color ?? p.payload?.fill }}
            />
            <span className="text-foreground">{p.name}</span>
            <span className="ml-auto font-medium tabular-nums text-foreground">
              {valueFormatter ? valueFormatter(Number(p.value)) : p.value}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

type DeptDatum = { name: string; open: number; done: number };
type ValueDatum = { name: string; value: number };

export function DashboardCharts({
  byDepartment,
  topVendors,
  byCategory,
}: {
  byDepartment: DeptDatum[];
  topVendors: ValueDatum[];
  byCategory: ValueDatum[];
}) {
  const hasDept = byDepartment.some((d) => d.open + d.done > 0);
  const hasVendors = topVendors.some((v) => v.value > 0);
  const hasCategory = byCategory.some((c) => c.value > 0);

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
      {/* Tasks by department — grouped horizontal bars */}
      <Card className="lg:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Tasks by department</CardTitle>
          <CardDescription>Open vs. completed work</CardDescription>
        </CardHeader>
        <CardContent>
          {hasDept ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={byDepartment}
                layout="vertical"
                margin={{ top: 4, right: 12, left: 4, bottom: 0 }}
                barGap={2}
              >
                <CartesianGrid
                  horizontal={false}
                  stroke={GRID}
                  strokeDasharray="3 3"
                />
                <XAxis
                  type="number"
                  allowDecimals={false}
                  stroke={AXIS}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <YAxis
                  type="category"
                  dataKey="name"
                  width={92}
                  stroke={AXIS}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                  content={<ChartTooltip />}
                />
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                />
                <Bar
                  dataKey="open"
                  name="Open"
                  fill="#6366f1"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
                <Bar
                  dataKey="done"
                  name="Done"
                  fill="#22c55e"
                  radius={[0, 4, 4, 0]}
                  barSize={10}
                />
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<BarChart3 className="h-6 w-6" />}
              title="No tasks yet"
              description="Work items will appear here once created."
            />
          )}
        </CardContent>
      </Card>

      {/* Spend by vendor — donut */}
      <Card className="lg:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Spend by vendor</CardTitle>
          <CardDescription>Top vendors by order value</CardDescription>
        </CardHeader>
        <CardContent>
          {hasVendors ? (
            <ResponsiveContainer width="100%" height={260}>
              <PieChart>
                <Tooltip
                  content={
                    <ChartTooltip valueFormatter={(v) => formatINR(v)} />
                  }
                />
                <Pie
                  data={topVendors}
                  dataKey="value"
                  nameKey="name"
                  innerRadius={55}
                  outerRadius={88}
                  paddingAngle={2}
                  stroke="hsl(var(--background))"
                  strokeWidth={2}
                >
                  {topVendors.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Pie>
                <Legend
                  iconType="circle"
                  iconSize={8}
                  wrapperStyle={{ fontSize: 11, paddingTop: 8 }}
                />
              </PieChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<PieIcon className="h-6 w-6" />}
              title="No spend recorded"
              description="Vendor spend appears once orders are placed."
            />
          )}
        </CardContent>
      </Card>

      {/* Inventory by category — bars */}
      <Card className="lg:col-span-1">
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Inventory by category</CardTitle>
          <CardDescription>Items tracked per category</CardDescription>
        </CardHeader>
        <CardContent>
          {hasCategory ? (
            <ResponsiveContainer width="100%" height={260}>
              <BarChart
                data={byCategory}
                margin={{ top: 4, right: 8, left: -16, bottom: 0 }}
              >
                <CartesianGrid
                  vertical={false}
                  stroke={GRID}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="name"
                  stroke={AXIS}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                  interval={0}
                  angle={-20}
                  textAnchor="end"
                  height={52}
                />
                <YAxis
                  allowDecimals={false}
                  stroke={AXIS}
                  fontSize={11}
                  tickLine={false}
                  axisLine={false}
                />
                <Tooltip
                  cursor={{ fill: "hsl(var(--muted) / 0.4)" }}
                  content={<ChartTooltip />}
                />
                <Bar dataKey="value" name="Items" radius={[4, 4, 0, 0]} barSize={28}>
                  {byCategory.map((_, i) => (
                    <Cell key={i} fill={PALETTE[i % PALETTE.length]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState
              icon={<Boxes className="h-6 w-6" />}
              title="No inventory yet"
              description="Stock categories appear once items are added."
            />
          )}
        </CardContent>
      </Card>
    </div>
  );
}
