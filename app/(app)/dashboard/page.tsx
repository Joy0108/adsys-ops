import { format } from "date-fns";
import {
  AlertTriangle,
  CheckSquare,
  IndianRupee,
  PackageMinus,
  ShoppingCart,
  Truck,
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

      {/* Stat grid */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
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
      </div>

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
