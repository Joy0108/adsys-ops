"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format, parseISO } from "date-fns";
import {
  Area,
  AreaChart,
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
  CalendarRange,
  PieChart as PieIcon,
  Receipt,
  Trash2,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { toast } from "sonner";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { formatINR } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { deleteCashEntryAction } from "@/app/(app)/finance/actions";

// Pleasant, dark/light-friendly palette for chart series.
const PALETTE = [
  "#6366f1", // indigo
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

type ValueDatum = { name: string; value: number };
type TrendDatum = { month: string; value: number };

type PaymentDetail = {
  id: string;
  paidOn: string;
  amount: number;
  orderId: string;
  poId: string | null;
  vendorName: string | null;
  departmentName: string | null;
  note: string | null;
};

export type FinanceSummary = {
  totalFunds: number;
  totalPaid: number;
  netBalance: number;
  pendingPayments: number;
  expensesByDepartment: ValueDatum[];
  monthlyTrend: TrendDatum[];
  recentPayments: PaymentDetail[];
};

/**
 * The currently-analysed period — either a calendar month or a custom
 * [from, to] date range. Both shapes carry the same analysis payload so the
 * rendering below is identical regardless of mode.
 */
export type ActivePeriod = {
  total: number;
  byDepartment: ValueDatum[];
  payments: PaymentDetail[];
} & (
  | { mode: "month"; month: string }
  | { mode: "range"; from: string; to: string }
);

export type CashEntryRow = {
  id: string;
  entryDate: string;
  amount: string;
  kind: string;
  note: string | null;
};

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

function fmtMonth(month: string): string {
  // month is "YYYY-MM"
  try {
    return format(parseISO(`${month}-01`), "MMM yyyy");
  } catch {
    return month;
  }
}

function fmtDate(d: string | null): string {
  if (!d) return "—";
  try {
    return format(parseISO(d), "d MMM yyyy");
  } catch {
    return d;
  }
}

export function FinanceView({
  summary,
  period,
  availableMonths,
  cashEntries,
}: {
  summary: FinanceSummary;
  period: ActivePeriod;
  availableMonths: string[];
  cashEntries: CashEntryRow[];
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  const trend = summary.monthlyTrend.map((t) => ({
    ...t,
    label: fmtMonth(t.month),
  }));
  const hasTrend = trend.some((t) => t.value > 0);
  const hasDept = summary.expensesByDepartment.some((d) => d.value > 0);

  // --- period selection ---------------------------------------------------
  const isRange = period.mode === "range";
  const monthValue = period.mode === "month" ? period.month : "";

  // Local state for the custom-range inputs (seeded from the active range).
  const [from, setFrom] = React.useState(
    period.mode === "range" ? period.from : "",
  );
  const [to, setTo] = React.useState(period.mode === "range" ? period.to : "");

  React.useEffect(() => {
    if (period.mode === "range") {
      setFrom(period.from);
      setTo(period.to);
    }
  }, [period]);

  // The month picker pushes ?month= so the server re-fetches monthlyExpenses.
  const monthOptions = availableMonths.length
    ? availableMonths
    : period.mode === "month"
      ? [period.month]
      : [];

  function onMonthChange(m: string) {
    const params = new URLSearchParams();
    params.set("month", m);
    router.push(`/finance?${params.toString()}`);
  }

  function applyRange() {
    if (!from || !to) {
      toast.error("Pick both a From and a To date.");
      return;
    }
    const params = new URLSearchParams();
    params.set("from", from);
    params.set("to", to);
    router.push(`/finance?${params.toString()}`);
  }

  function switchToRange() {
    if (period.mode === "range") return;
    // Seed an initial range from the active month, if any.
    if (period.mode === "month" && period.month) {
      const start = `${period.month}-01`;
      const end = format(
        new Date(
          parseISO(`${period.month}-01`).getFullYear(),
          parseISO(`${period.month}-01`).getMonth() + 1,
          0,
        ),
        "yyyy-MM-dd",
      );
      setFrom(start);
      setTo(end);
    }
  }

  // Switching back to month mode just re-navigates to the latest month.
  function switchToMonth() {
    if (period.mode === "month") return;
    const m = availableMonths[0] ?? new Date().toISOString().slice(0, 7);
    onMonthChange(m);
  }

  // When the user clicks "Custom range" we want the range panel visible even
  // before they apply. Track an intent flag that defaults to the active mode.
  const [rangeIntent, setRangeIntent] = React.useState(isRange);
  React.useEffect(() => {
    setRangeIntent(isRange);
  }, [isRange]);
  const showRangePanel = rangeIntent || isRange;

  function onDelete(id: string) {
    startTransition(async () => {
      const res = await deleteCashEntryAction(id);
      if (res.ok) {
        toast.success("Entry removed.");
        router.refresh();
      } else {
        toast.error("Could not remove entry.");
      }
    });
  }

  // --- period labels / export ---------------------------------------------
  const periodLabel = isRange
    ? `${fmtDate(period.from)} – ${fmtDate(period.to)}`
    : period.mode === "month"
      ? fmtMonth(period.month)
      : "";

  const exportFilename = isRange
    ? `expenses-${period.from}_to_${period.to}`
    : period.mode === "month"
      ? `expenses-${period.month}`
      : "expenses";

  const periodExportRows = period.payments;

  return (
    <div className="space-y-6">
      {/* ---------------------------------------------------------------- (1) charts */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Monthly cashflow — area */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <TrendingUp className="h-4 w-4 text-muted-foreground" />
              Monthly cashflow
            </CardTitle>
            <CardDescription>
              Actual payments settled, last 12 months
            </CardDescription>
          </CardHeader>
          <CardContent>
            {hasTrend ? (
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart
                  data={trend}
                  margin={{ top: 4, right: 12, left: -8, bottom: 0 }}
                >
                  <defs>
                    <linearGradient id="cashflow" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="#6366f1" stopOpacity={0.35} />
                      <stop offset="100%" stopColor="#6366f1" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid
                    vertical={false}
                    stroke={GRID}
                    strokeDasharray="3 3"
                  />
                  <XAxis
                    dataKey="label"
                    stroke={AXIS}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    stroke={AXIS}
                    fontSize={11}
                    tickLine={false}
                    axisLine={false}
                    width={64}
                    tickFormatter={(v) => formatINR(Number(v))}
                  />
                  <Tooltip
                    cursor={{ stroke: "hsl(var(--border))" }}
                    content={
                      <ChartTooltip valueFormatter={(v) => formatINR(v)} />
                    }
                  />
                  <Area
                    type="monotone"
                    dataKey="value"
                    name="Paid"
                    stroke="#6366f1"
                    strokeWidth={2}
                    fill="url(#cashflow)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={<TrendingUp className="h-6 w-6" />}
                title="No payments yet"
                description="Cashflow appears once installments are paid against orders."
              />
            )}
          </CardContent>
        </Card>

        {/* Expenses by department — donut (all-time) */}
        <Card>
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <PieIcon className="h-4 w-4 text-muted-foreground" />
              Expenses by department
            </CardTitle>
            <CardDescription>All-time, by amount paid</CardDescription>
          </CardHeader>
          <CardContent>
            {hasDept ? (
              <ResponsiveContainer width="100%" height={260}>
                <PieChart>
                  <Tooltip
                    content={
                      <ChartTooltip valueFormatter={(v) => formatINR(v)} />
                    }
                  />
                  <Pie
                    data={summary.expensesByDepartment}
                    dataKey="value"
                    nameKey="name"
                    innerRadius={55}
                    outerRadius={88}
                    paddingAngle={2}
                    stroke="hsl(var(--background))"
                    strokeWidth={2}
                  >
                    {summary.expensesByDepartment.map((_, i) => (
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
                title="No expenses recorded"
                description="Department spend appears once payments are made."
              />
            )}
          </CardContent>
        </Card>
      </div>

      {/* ---------------------------------------------------------------- (2) period analysis */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <CalendarRange className="h-4 w-4 text-muted-foreground" />
                Period analysis
              </CardTitle>
              <CardDescription>
                {periodLabel} · {formatINR(period.total)} paid
              </CardDescription>
            </div>

            <div className="flex flex-col items-stretch gap-2 sm:items-end">
              {/* Mode toggle */}
              <div className="inline-flex rounded-lg border bg-muted/40 p-0.5 text-xs font-medium">
                <button
                  type="button"
                  onClick={switchToMonth}
                  className={cn(
                    "rounded-md px-3 py-1 transition-colors",
                    !showRangePanel
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Month
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setRangeIntent(true);
                    switchToRange();
                  }}
                  className={cn(
                    "rounded-md px-3 py-1 transition-colors",
                    showRangePanel
                      ? "bg-background text-foreground shadow-sm"
                      : "text-muted-foreground hover:text-foreground",
                  )}
                >
                  Custom range
                </button>
              </div>

              {/* Active control: month select OR range inputs */}
              <div className="flex flex-wrap items-end justify-end gap-2">
                {showRangePanel ? (
                  <>
                    <div className="space-y-1">
                      <Label
                        htmlFor="period-from"
                        className="text-[11px] text-muted-foreground"
                      >
                        From
                      </Label>
                      <Input
                        id="period-from"
                        type="date"
                        value={from}
                        max={to || undefined}
                        onChange={(e) => setFrom(e.target.value)}
                        className="h-9 w-[150px]"
                      />
                    </div>
                    <div className="space-y-1">
                      <Label
                        htmlFor="period-to"
                        className="text-[11px] text-muted-foreground"
                      >
                        To
                      </Label>
                      <Input
                        id="period-to"
                        type="date"
                        value={to}
                        min={from || undefined}
                        onChange={(e) => setTo(e.target.value)}
                        className="h-9 w-[150px]"
                      />
                    </div>
                    <Button
                      type="button"
                      onClick={applyRange}
                      disabled={!from || !to}
                      className="h-9"
                    >
                      Apply
                    </Button>
                  </>
                ) : (
                  <Select value={monthValue} onValueChange={onMonthChange}>
                    <SelectTrigger className="w-[160px]">
                      <SelectValue placeholder="Select month" />
                    </SelectTrigger>
                    <SelectContent>
                      {monthOptions.map((m) => (
                        <SelectItem key={m} value={m}>
                          {fmtMonth(m)}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                <ExportCsvButton
                  filename={exportFilename}
                  columns={[
                    { key: "paidOn", label: "Date" },
                    {
                      key: "vendorName",
                      label: "Vendor",
                      get: (r: PaymentDetail) => r.vendorName ?? "",
                    },
                    {
                      key: "poId",
                      label: "PO ID",
                      get: (r: PaymentDetail) => r.poId ?? "",
                    },
                    {
                      key: "departmentName",
                      label: "Department",
                      get: (r: PaymentDetail) =>
                        r.departmentName ?? "Unassigned",
                    },
                    {
                      key: "amount",
                      label: "Amount",
                      get: (r: PaymentDetail) => r.amount,
                    },
                  ]}
                  rows={periodExportRows}
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          <p className="text-xs text-muted-foreground">
            These are <span className="font-medium text-foreground">actual
            installments paid</span> in this period — not order totals.
          </p>

          {period.total === 0 ? (
            <EmptyState
              icon={<Receipt className="h-6 w-6" />}
              title="No payments in this period"
              description={
                isRange
                  ? "Adjust the date range, or record payments against orders in Procurement."
                  : "Pick another month, or record payments against orders in Procurement."
              }
            />
          ) : (
            <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
              {/* Department breakdown */}
              <div className="lg:col-span-1">
                <h4 className="mb-2 text-xs font-medium text-muted-foreground">
                  By department
                </h4>
                <div className="rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Department</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {period.byDepartment.map((d) => (
                        <TableRow key={d.name}>
                          <TableCell className="font-medium">{d.name}</TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatINR(d.value)}
                          </TableCell>
                        </TableRow>
                      ))}
                      <TableRow className="border-t-2 hover:bg-transparent">
                        <TableCell className="font-semibold">Total</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatINR(period.total)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>
              </div>

              {/* Detailed payments */}
              <div className="lg:col-span-2">
                <h4 className="mb-2 text-xs font-medium text-muted-foreground">
                  Payments ({period.payments.length})
                </h4>
                <div className="rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>PO ID</TableHead>
                        <TableHead>Department</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {period.payments.map((p) => (
                        <TableRow key={p.id}>
                          <TableCell className="whitespace-nowrap text-muted-foreground">
                            {fmtDate(p.paidOn)}
                          </TableCell>
                          <TableCell className="font-medium">
                            {p.vendorName ?? "—"}
                          </TableCell>
                          <TableCell className="font-mono text-xs text-muted-foreground">
                            {p.poId ?? "—"}
                          </TableCell>
                          <TableCell className="text-muted-foreground">
                            {p.departmentName ?? "Unassigned"}
                          </TableCell>
                          <TableCell className="text-right tabular-nums">
                            {formatINR(p.amount)}
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- (3) funds ledger */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Wallet className="h-4 w-4 text-muted-foreground" />
            Funds ledger
          </CardTitle>
          <CardDescription>
            Cash made available to the operation
          </CardDescription>
        </CardHeader>
        <CardContent>
          {cashEntries.length === 0 ? (
            <EmptyState
              icon={<Wallet className="h-6 w-6" />}
              title="No funds recorded"
              description="Use “Add funds” to record cash available against payments."
            />
          ) : (
            <div className="rounded-xl border">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Date</TableHead>
                    <TableHead>Kind</TableHead>
                    <TableHead className="text-right">Amount</TableHead>
                    <TableHead>Note</TableHead>
                    <TableHead className="w-10" />
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {cashEntries.map((e) => (
                    <TableRow key={e.id}>
                      <TableCell className="whitespace-nowrap text-muted-foreground">
                        {fmtDate(e.entryDate)}
                      </TableCell>
                      <TableCell className="capitalize">{e.kind}</TableCell>
                      <TableCell className="text-right tabular-nums font-medium text-success">
                        {formatINR(Number(e.amount))}
                      </TableCell>
                      <TableCell className="max-w-[280px] truncate text-muted-foreground">
                        {e.note || "—"}
                      </TableCell>
                      <TableCell>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="h-7 w-7 text-muted-foreground hover:text-destructive"
                          onClick={() => onDelete(e.id)}
                          disabled={pending}
                          aria-label="Delete entry"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
