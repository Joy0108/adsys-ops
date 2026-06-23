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
  HandCoins,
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
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { formatINR, cn } from "@/lib/utils";
import {
  deleteCashEntryAction,
  deleteExpenseAction,
} from "@/app/(app)/finance/actions";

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

type DeptRef = { id: string; name: string };

export type ExpenseTxn = {
  id: string;
  kind: "payment" | "expense";
  date: string;
  amount: number;
  label: string;
  vendorName: string | null;
  poId: string | null;
  departments: DeptRef[];
  note: string | null;
};

type PeriodReimbursement = {
  providerName: string | null;
  sourceLabel: string | null;
  amountNum: number;
  receivedDate: string | null;
};

export type FinanceSummary = {
  totalFunds: number;
  netExpenses: number;
  reimbursementsReceived: number;
  netBalance: number;
  netBalanceAfterReimbursement: number;
  pendingPayments: number;
  expensesByDepartment: ValueDatum[];
  monthlyTrend: TrendDatum[];
  recent: ExpenseTxn[];
};

/**
 * The currently-analysed period — either a calendar month or a custom
 * [from, to] date range. Both shapes carry the same analysis payload so the
 * rendering below is identical regardless of mode.
 */
export type ActivePeriod = {
  total: number;
  byDepartment: ValueDatum[];
  transactions: ExpenseTxn[];
  reimbursements: PeriodReimbursement[];
  reimbursementsTotal: number;
} & ({ mode: "month"; month: string } | { mode: "range"; from: string; to: string });

export type CashEntryRow = {
  id: string;
  entryDate: string;
  amount: string;
  kind: string;
  note: string | null;
};

export type ExpenseRow = {
  id: string;
  description: string;
  expenseDate: string;
  amountNum: number;
  note: string | null;
  departments: DeptRef[];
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

function DeptChips({ departments }: { departments: DeptRef[] }) {
  if (!departments.length) {
    return <span className="text-xs text-muted-foreground">Unassigned</span>;
  }
  return (
    <div className="flex flex-wrap gap-1">
      {departments.map((d, i) => (
        <Badge key={d.id + i} variant="secondary" className="font-normal">
          {d.name}
        </Badge>
      ))}
    </div>
  );
}

export function FinanceView({
  summary,
  period,
  availableMonths,
  cashEntries,
  expenses,
}: {
  summary: FinanceSummary;
  period: ActivePeriod;
  availableMonths: string[];
  cashEntries: CashEntryRow[];
  expenses: ExpenseRow[];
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

  function switchToMonth() {
    if (period.mode === "month") return;
    const m = availableMonths[0] ?? new Date().toISOString().slice(0, 7);
    onMonthChange(m);
  }

  const [rangeIntent, setRangeIntent] = React.useState(isRange);
  React.useEffect(() => {
    setRangeIntent(isRange);
  }, [isRange]);
  const showRangePanel = rangeIntent || isRange;

  function onDeleteCash(id: string) {
    startTransition(async () => {
      const res = await deleteCashEntryAction(id);
      if (res.ok) {
        toast.success("Funds entry removed.");
        router.refresh();
      } else {
        toast.error("Could not remove entry.");
      }
    });
  }

  function onDeleteExpense(id: string) {
    startTransition(async () => {
      const res = await deleteExpenseAction(id);
      if (res.ok) {
        toast.success("Expense removed.");
        router.refresh();
      } else {
        toast.error("Could not remove expense.");
      }
    });
  }

  // --- period labels / export ---------------------------------------------
  const periodLabel = isRange
    ? `${fmtDate(period.mode === "range" ? period.from : null)} – ${fmtDate(
        period.mode === "range" ? period.to : null,
      )}`
    : period.mode === "month"
      ? fmtMonth(period.month)
      : "";

  const exportFilename =
    period.mode === "range"
      ? `expenses-${period.from}_to_${period.to}`
      : period.mode === "month"
        ? `expenses-${period.month}`
        : "expenses";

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
              Net expenses (payments + recorded), last 12 months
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
                    name="Expenses"
                    stroke="#6366f1"
                    strokeWidth={2}
                    fill="url(#cashflow)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <EmptyState
                icon={<TrendingUp className="h-6 w-6" />}
                title="No expenses yet"
                description="Cashflow appears once payments are made or expenses recorded."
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
            <CardDescription>All-time, split across departments</CardDescription>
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
                description="Department spend appears once payments or expenses are recorded."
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
                {periodLabel} · {formatINR(period.total)} expenses ·{" "}
                {formatINR(period.reimbursementsTotal)} reimbursed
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
                    { key: "date", label: "Date" },
                    {
                      key: "kind",
                      label: "Type",
                      get: (r: ExpenseTxn) =>
                        r.kind === "payment" ? "Payment" : "Expense",
                    },
                    { key: "label", label: "Label" },
                    {
                      key: "vendorName",
                      label: "Vendor",
                      get: (r: ExpenseTxn) => r.vendorName ?? "",
                    },
                    {
                      key: "poId",
                      label: "PO ID",
                      get: (r: ExpenseTxn) => r.poId ?? "",
                    },
                    {
                      key: "departments",
                      label: "Departments",
                      get: (r: ExpenseTxn) =>
                        r.departments.map((d) => d.name).join("; ") ||
                        "Unassigned",
                    },
                    {
                      key: "amount",
                      label: "Amount",
                      get: (r: ExpenseTxn) => r.amount,
                    },
                  ]}
                  rows={period.transactions}
                />
              </div>
            </div>
          </div>
        </CardHeader>
        <CardContent className="space-y-5">
          {/* Period totals */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="rounded-xl border bg-card p-4">
              <div className="text-xs font-medium text-muted-foreground">
                Expenses in period
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums">
                {formatINR(period.total)}
              </div>
            </div>
            <div className="rounded-xl border bg-success/5 p-4">
              <div className="text-xs font-medium text-muted-foreground">
                Reimbursements received in period
              </div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-success">
                {formatINR(period.reimbursementsTotal)}
              </div>
            </div>
          </div>

          <p className="text-xs text-muted-foreground">
            Expenses are{" "}
            <span className="font-medium text-foreground">
              actual order installments paid + recorded expenses
            </span>{" "}
            in this period — not order totals.
          </p>

          {period.total === 0 && period.reimbursementsTotal === 0 ? (
            <EmptyState
              icon={<Receipt className="h-6 w-6" />}
              title="Nothing in this period"
              description={
                isRange
                  ? "Adjust the date range, or record payments / expenses."
                  : "Pick another month, or record payments / expenses."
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
                      {period.byDepartment.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={2}
                            className="text-center text-xs text-muted-foreground"
                          >
                            No expenses in period.
                          </TableCell>
                        </TableRow>
                      ) : (
                        period.byDepartment.map((d) => (
                          <TableRow key={d.name}>
                            <TableCell className="font-medium">
                              {d.name}
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatINR(d.value)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                      <TableRow className="border-t-2 hover:bg-transparent">
                        <TableCell className="font-semibold">Total</TableCell>
                        <TableCell className="text-right font-semibold tabular-nums">
                          {formatINR(period.total)}
                        </TableCell>
                      </TableRow>
                    </TableBody>
                  </Table>
                </div>

                {/* Reimbursements in period */}
                <h4 className="mb-2 mt-5 text-xs font-medium text-muted-foreground">
                  Reimbursements ({period.reimbursements.length})
                </h4>
                <div className="rounded-xl border">
                  {period.reimbursements.length === 0 ? (
                    <p className="px-3 py-4 text-center text-xs text-muted-foreground">
                      None received in this period.
                    </p>
                  ) : (
                    <ul className="divide-y">
                      {period.reimbursements.map((r, i) => (
                        <li
                          key={i}
                          className="flex items-start justify-between gap-3 px-3 py-2"
                        >
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5 text-sm font-medium">
                              <HandCoins className="h-3.5 w-3.5 shrink-0 text-success" />
                              <span className="truncate">
                                {r.providerName ?? "—"}
                              </span>
                            </div>
                            <div className="truncate text-[11px] text-muted-foreground">
                              {r.sourceLabel ?? "—"} · {fmtDate(r.receivedDate)}
                            </div>
                          </div>
                          <span className="shrink-0 tabular-nums text-sm font-medium text-success">
                            {formatINR(r.amountNum)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              </div>

              {/* Detailed transactions */}
              <div className="lg:col-span-2">
                <h4 className="mb-2 text-xs font-medium text-muted-foreground">
                  Transactions ({period.transactions.length})
                </h4>
                <div className="rounded-xl border">
                  <Table>
                    <TableHeader>
                      <TableRow>
                        <TableHead>Date</TableHead>
                        <TableHead>Type</TableHead>
                        <TableHead>Label</TableHead>
                        <TableHead>Vendor</TableHead>
                        <TableHead>Departments</TableHead>
                        <TableHead className="text-right">Amount</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {period.transactions.length === 0 ? (
                        <TableRow>
                          <TableCell
                            colSpan={6}
                            className="text-center text-xs text-muted-foreground"
                          >
                            No transactions in period.
                          </TableCell>
                        </TableRow>
                      ) : (
                        period.transactions.map((t) => (
                          <TableRow key={t.id}>
                            <TableCell className="whitespace-nowrap text-muted-foreground">
                              {fmtDate(t.date)}
                            </TableCell>
                            <TableCell>
                              <Badge
                                variant={
                                  t.kind === "payment" ? "secondary" : "outline"
                                }
                                className="font-normal"
                              >
                                {t.kind === "payment" ? "Payment" : "Expense"}
                              </Badge>
                            </TableCell>
                            <TableCell className="max-w-[200px] truncate font-medium">
                              {t.label}
                            </TableCell>
                            <TableCell className="text-muted-foreground">
                              {t.vendorName ?? "—"}
                            </TableCell>
                            <TableCell>
                              <DeptChips departments={t.departments} />
                            </TableCell>
                            <TableCell className="text-right tabular-nums">
                              {formatINR(t.amount)}
                            </TableCell>
                          </TableRow>
                        ))
                      )}
                    </TableBody>
                  </Table>
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      {/* ---------------------------------------------------------------- (3) ledgers */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Funds ledger */}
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
                description="Use “Add funds” to record cash available against expenses."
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
                        <TableCell className="text-right font-medium tabular-nums text-success">
                          {formatINR(Number(e.amount))}
                        </TableCell>
                        <TableCell className="max-w-[200px] truncate text-muted-foreground">
                          {e.note || "—"}
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => onDeleteCash(e.id)}
                            disabled={pending}
                            aria-label="Delete funds entry"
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

        {/* Expenses ledger */}
        <Card>
          <CardHeader className="pb-3">
            <CardTitle className="flex items-center gap-2 text-base">
              <Receipt className="h-4 w-4 text-muted-foreground" />
              Recorded expenses
            </CardTitle>
            <CardDescription>
              Direct expenses logged against departments
            </CardDescription>
          </CardHeader>
          <CardContent>
            {expenses.length === 0 ? (
              <EmptyState
                icon={<Receipt className="h-6 w-6" />}
                title="No expenses recorded"
                description="Use “Add expense” to log a direct operating expense."
              />
            ) : (
              <div className="rounded-xl border">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Description</TableHead>
                      <TableHead className="text-right">Amount</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Departments</TableHead>
                      <TableHead className="w-10" />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {expenses.map((e) => (
                      <TableRow key={e.id}>
                        <TableCell className="max-w-[180px] truncate font-medium">
                          {e.description}
                        </TableCell>
                        <TableCell className="text-right font-medium tabular-nums">
                          {formatINR(e.amountNum)}
                        </TableCell>
                        <TableCell className="whitespace-nowrap text-muted-foreground">
                          {fmtDate(e.expenseDate)}
                        </TableCell>
                        <TableCell>
                          <DeptChips departments={e.departments} />
                        </TableCell>
                        <TableCell>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            onClick={() => onDeleteExpense(e.id)}
                            disabled={pending}
                            aria-label="Delete expense"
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
    </div>
  );
}
