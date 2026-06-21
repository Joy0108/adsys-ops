import Link from "next/link";
import { format } from "date-fns";
import {
  AlertTriangle,
  ArrowUpRight,
  BadgeIndianRupee,
  CheckSquare,
  Clock,
  IndianRupee,
  PackageMinus,
  ShoppingCart,
  Truck,
  Wallet,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getDashboardSummary } from "@/lib/domain/dashboard";
import { listOrders } from "@/lib/domain/procurement";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DashboardCharts } from "@/components/dashboard/charts";
import { InsightsPanel } from "@/components/dashboard/insights-panel";
import { RecentOrders } from "@/components/dashboard/recent-orders";
import { formatINR } from "@/lib/utils";

export default async function DashboardPage() {
  const [user, summary, orders] = await Promise.all([
    getCurrentUser(),
    getDashboardSummary(),
    listOrders(),
  ]);

  const { work, proc, inv, insights } = summary;
  const firstName = user?.name?.split(/\s+/)[0] ?? "there";
  const today = format(new Date(), "EEEE, d MMMM yyyy");
  const recentOrders = orders.slice(0, 6);

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Good day, ${firstName}`}
        description={`Here's your operations snapshot for ${today}.`}
      />

      {/* Stat grid — two balanced rows of four */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        <StatCard
          label="Open tasks"
          value={work.open}
          hint={`${work.completionRate}% completion rate`}
          icon={<CheckSquare className="h-4 w-4" />}
        />
        <StatCard
          label="Delayed"
          value={work.delayed}
          hint={
            work.delayed > 0 ? "Past due — needs attention" : "Nothing overdue"
          }
          tone="destructive"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          label="Pending requests"
          value={proc.pendingRequests}
          hint={`${proc.totalRequests} request${proc.totalRequests === 1 ? "" : "s"} total`}
          tone="warning"
          icon={<ShoppingCart className="h-4 w-4" />}
        />
        <StatCard
          label="Active orders"
          value={proc.activeOrders}
          hint={`${proc.delivered} delivered`}
          tone="info"
          icon={<Truck className="h-4 w-4" />}
        />
        <StatCard
          label="Low stock"
          value={inv.low}
          hint={
            inv.expiringSoon > 0
              ? `${inv.expiringSoon} expiring soon`
              : "Stock levels healthy"
          }
          tone="warning"
          icon={<PackageMinus className="h-4 w-4" />}
        />
        <StatCard
          label="Total spend"
          value={formatINR(proc.totalSpend)}
          hint={`${proc.totalOrders} order${proc.totalOrders === 1 ? "" : "s"} placed`}
          tone="success"
          icon={<IndianRupee className="h-4 w-4" />}
        />
        <StatCard
          label="Total paid"
          value={formatINR(proc.totalPaid)}
          hint={
            proc.totalSpend > 0
              ? `${Math.round((proc.totalPaid / proc.totalSpend) * 100)}% of spend settled`
              : "No payments yet"
          }
          icon={<Wallet className="h-4 w-4" />}
        />
        <StatCard
          label="Pending payments"
          value={formatINR(proc.pendingPayments)}
          hint={
            proc.pendingPayments > 0
              ? "Outstanding to vendors"
              : "Nothing outstanding"
          }
          tone="warning"
          icon={<BadgeIndianRupee className="h-4 w-4" />}
        />
      </div>

      {/* Cashflow hint */}
      <Link
        href="/finance"
        className="group flex items-center gap-3 rounded-xl border bg-card px-4 py-3 transition-colors hover:bg-accent/50"
      >
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Clock className="h-4 w-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground">
            {formatINR(proc.pendingPayments)} pending across active orders
          </p>
          <p className="text-xs text-muted-foreground">
            Open Finance for the full cashflow — payments, cash entries and dues.
          </p>
        </div>
        <span className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors group-hover:text-foreground">
          View finance
          <ArrowUpRight className="h-3.5 w-3.5" />
        </span>
      </Link>

      {/* Charts */}
      <DashboardCharts
        byDepartment={work.byDepartment}
        topVendors={proc.topVendors}
        byCategory={inv.byCategory}
      />

      {/* Insights + recent orders */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightsPanel insights={insights} />
        <RecentOrders orders={recentOrders} />
      </div>
    </div>
  );
}
