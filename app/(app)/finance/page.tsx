import { Wallet, IndianRupee, Receipt, Scale } from "lucide-react";

import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  financeSummary,
  availableMonths,
  monthlyExpenses,
  expensesInRange,
  listCashEntries,
} from "@/lib/domain/finance";
import { formatINR } from "@/lib/utils";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { FinanceView, type ActivePeriod } from "@/components/finance/finance-view";
import { AddFundsDialog } from "@/components/finance/add-funds-dialog";

export const dynamic = "force-dynamic";

function currentMonth(): string {
  return new Date().toISOString().slice(0, 7);
}

function first(v: string | string[] | undefined): string | undefined {
  return Array.isArray(v) ? v[0] : v;
}

export default async function FinancePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawMonth = first(sp.month);
  const from = first(sp.from);
  const to = first(sp.to);

  const [summary, months, cashEntries] = await Promise.all([
    financeSummary(),
    availableMonths(),
    listCashEntries(),
  ]);

  // Custom range takes precedence when both ends are present.
  let period: ActivePeriod;
  if (from && to) {
    const range = await expensesInRange(from, to);
    period = {
      mode: "range",
      total: range.total,
      byDepartment: range.byDepartment,
      payments: range.payments,
      from: range.start,
      to: range.end,
    };
  } else {
    const month = rawMonth || months[0] || currentMonth();
    const monthly = await monthlyExpenses(month);
    period = {
      mode: "month",
      total: monthly.total,
      byDepartment: monthly.byDepartment,
      payments: monthly.payments,
      month: monthly.month,
    };
  }

  const netPositive = summary.netBalance >= 0;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance"
        description="Cashflow, funds and department-wise expenses"
        actions={<AddFundsDialog />}
      />

      {/* Net balance + supporting stats */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-4">
        {/* Prominent net balance card */}
        <Card
          className={cn(
            "relative overflow-hidden p-5 lg:row-span-1",
            netPositive
              ? "border-success/30 bg-success/5"
              : "border-destructive/30 bg-destructive/5",
          )}
        >
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Net balance
            </span>
            <Scale
              className={cn(
                "h-4 w-4",
                netPositive ? "text-success" : "text-destructive",
              )}
            />
          </div>
          <div
            className={cn(
              "mt-2 text-3xl font-semibold tracking-tight tabular-nums",
              netPositive ? "text-success" : "text-destructive",
            )}
          >
            {formatINR(summary.netBalance)}
          </div>
          <div className="mt-1.5 text-[11px] text-muted-foreground">
            Funds {formatINR(summary.totalFunds)} − Paid{" "}
            {formatINR(summary.totalPaid)}
          </div>
        </Card>

        <StatCard
          label="Total funds"
          value={formatINR(summary.totalFunds)}
          hint="Cash made available"
          icon={<Wallet className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="Total paid"
          value={formatINR(summary.totalPaid)}
          hint="Installments settled to vendors"
          icon={<IndianRupee className="h-4 w-4" />}
        />
        <StatCard
          label="Pending payments"
          value={formatINR(summary.pendingPayments)}
          hint={
            summary.pendingPayments > 0
              ? "Outstanding across active orders"
              : "Nothing outstanding"
          }
          icon={<Receipt className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      <FinanceView
        summary={summary}
        period={period}
        availableMonths={months}
        cashEntries={cashEntries}
      />
    </div>
  );
}
