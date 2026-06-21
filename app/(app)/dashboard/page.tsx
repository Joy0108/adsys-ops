import { format } from "date-fns";
import {
  Activity,
  AlertTriangle,
  CheckSquare,
  PackageMinus,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { getCurrentUser } from "@/lib/auth/session";
import { getDashboardSummary } from "@/lib/domain/dashboard";
import { listDailyUpdates } from "@/lib/domain/ai-events";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { DashboardCharts } from "@/components/dashboard/charts";
import { InsightsPanel } from "@/components/dashboard/insights-panel";
import { RecentActivity } from "@/components/dashboard/recent-activity";

export default async function DashboardPage() {
  const [user, summary, updates] = await Promise.all([
    getCurrentUser(),
    getDashboardSummary(),
    listDailyUpdates(6),
  ]);

  const { work, proc, inv, appr, ai, insights } = summary;
  const firstName = user?.name?.split(/\s+/)[0] ?? "there";
  const today = format(new Date(), "EEEE, d MMMM yyyy");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Dashboard"
        description={`Good day, ${firstName} — here's your operations snapshot for ${today}.`}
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
          hint={work.delayed > 0 ? "Past due — needs attention" : "Nothing overdue"}
          tone="destructive"
          icon={<AlertTriangle className="h-4 w-4" />}
        />
        <StatCard
          label="Pending approvals"
          value={appr.pending}
          hint={appr.escalated > 0 ? `${appr.escalated} escalated` : "SLAs on track"}
          tone="warning"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Active POs"
          value={proc.activePOs}
          hint={`${proc.pendingRequests} request${proc.pendingRequests === 1 ? "" : "s"} pending`}
          tone="info"
          icon={<ShoppingCart className="h-4 w-4" />}
        />
        <StatCard
          label="Low stock"
          value={inv.low}
          hint={inv.expiringSoon > 0 ? `${inv.expiringSoon} expiring soon` : "Stock levels healthy"}
          tone="warning"
          icon={<PackageMinus className="h-4 w-4" />}
        />
        <StatCard
          label="AI auto-logged"
          value={ai.autoCommitted}
          hint={`${ai.pending} awaiting review`}
          tone="success"
          icon={<Activity className="h-4 w-4" />}
        />
      </div>

      {/* Charts */}
      <DashboardCharts
        byDepartment={work.byDepartment}
        topVendors={proc.topVendors}
        byCategory={inv.byCategory}
      />

      {/* Insights + recent activity */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <InsightsPanel insights={insights} />
        <RecentActivity updates={updates} />
      </div>
    </div>
  );
}
