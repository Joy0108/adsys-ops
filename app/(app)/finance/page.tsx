import { Wallet, Receipt, Scale, HandCoins, Clock, ShieldCheck } from "lucide-react";

import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  financeSummary,
  availableMonths,
  monthlyExpenses,
  expensesInRange,
  listCashEntries,
} from "@/lib/domain/finance";
import { listExpenses } from "@/lib/domain/expenses";
import { listDepartments } from "@/lib/domain/lookups";
import { formatINR, cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { FinanceView, type ActivePeriod } from "@/components/finance/finance-view";
import { AddFundsDialog } from "@/components/finance/add-funds-dialog";
import { ExpenseDialog } from "@/components/finance/expense-dialog";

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

  const [summary, months, cashEntries, expenses, departments] =
    await Promise.all([
      financeSummary(),
      availableMonths(),
      listCashEntries(),
      listExpenses(),
      listDepartments(),
    ]);

  // Custom range takes precedence when both ends are present.
  let period: ActivePeriod;
  if (from && to) {
    const range = await expensesInRange(from, to);
    period = {
      mode: "range",
      total: range.total,
      byDepartment: range.byDepartment,
      transactions: range.transactions,
      reimbursements: range.reimbursements,
      reimbursementsTotal: range.reimbursementsTotal,
      // expensesInRange normalises the order; mirror that here.
      from: from <= to ? from : to,
      to: from <= to ? to : from,
    };
  } else {
    const month = rawMonth || months[0] || currentMonth();
    const monthly = await monthlyExpenses(month);
    period = {
      mode: "month",
      total: monthly.total,
      byDepartment: monthly.byDepartment,
      transactions: monthly.transactions,
      reimbursements: monthly.reimbursements,
      reimbursementsTotal: monthly.reimbursementsTotal,
      month,
    };
  }

  const netPositive = summary.netBalance >= 0;
  const deptOptions = departments.map((d) => ({
    id: d.id,
    name: d.name,
    color: d.color,
  }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Finance"
        description="Cashflow, expenses, reimbursements and net position"
        actions={
          <>
            <AddFundsDialog />
            <ExpenseDialog departments={deptOptions} />
          </>
        }
      />

      {/* Prominent net-balance card group */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
        <Card
          className={cn(
            "relative overflow-hidden p-5",
            netPositive
              ? "border-border bg-card"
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
                netPositive ? "text-muted-foreground" : "text-destructive",
              )}
            />
          </div>
          <div
            className={cn(
              "mt-2 text-3xl font-semibold tracking-tight tabular-nums",
              netPositive ? "text-foreground" : "text-destructive",
            )}
          >
            {formatINR(summary.netBalance)}
          </div>
          <div className="mt-1.5 text-[11px] text-muted-foreground">
            Funds {formatINR(summary.totalFunds)} − Expenses{" "}
            {formatINR(summary.netExpenses)}
          </div>
        </Card>

        <Card className="relative overflow-hidden border-success/30 bg-success/5 p-5">
          <div className="flex items-start justify-between">
            <span className="text-xs font-medium text-muted-foreground">
              Net balance after reimbursement
            </span>
            <ShieldCheck className="h-4 w-4 text-success" />
          </div>
          <div className="mt-2 text-3xl font-semibold tracking-tight tabular-nums text-success">
            {formatINR(summary.netBalanceAfterReimbursement)}
          </div>
          <div className="mt-1.5 text-[11px] text-muted-foreground">
            Net balance + Reimbursements{" "}
            {formatINR(summary.reimbursementsReceived)}
          </div>
        </Card>
      </div>

      {/* Supporting stats */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total funds"
          value={formatINR(summary.totalFunds)}
          hint="Cash made available"
          icon={<Wallet className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="Net expenses"
          value={formatINR(summary.netExpenses)}
          hint="Payments paid + recorded expenses"
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label="Reimbursements received"
          value={formatINR(summary.reimbursementsReceived)}
          hint="Recovered from providers"
          icon={<HandCoins className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Pending payments"
          value={formatINR(summary.pendingPayments)}
          hint={
            summary.pendingPayments > 0
              ? "Outstanding across active orders"
              : "Nothing outstanding"
          }
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
        />
      </div>

      <FinanceView
        summary={summary}
        period={period}
        availableMonths={months}
        cashEntries={cashEntries}
        expenses={expenses}
      />
    </div>
  );
}
