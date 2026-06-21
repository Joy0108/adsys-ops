import {
  AlarmClock,
  CalendarClock,
  Inbox,
  PackageMinus,
  Truck,
} from "lucide-react";
import { computeInsights, type InsightGroup } from "@/lib/domain/insights";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { InsightsView } from "@/components/insights/insights-view";

type GroupKey = InsightGroup["key"];

const STAT_META: Record<
  GroupKey,
  {
    tone: "destructive" | "warning" | "info" | "default";
    icon: React.ReactNode;
    clear: string;
  }
> = {
  overdue: {
    tone: "destructive",
    icon: <AlarmClock className="h-4 w-4" />,
    clear: "Nothing overdue",
  },
  low_stock: {
    tone: "destructive",
    icon: <PackageMinus className="h-4 w-4" />,
    clear: "Stock healthy",
  },
  stalled_orders: {
    tone: "warning",
    icon: <Truck className="h-4 w-4" />,
    clear: "Deliveries on time",
  },
  requests: {
    tone: "warning",
    icon: <Inbox className="h-4 w-4" />,
    clear: "Inbox clear",
  },
  expiring: {
    tone: "info",
    icon: <CalendarClock className="h-4 w-4" />,
    clear: "None expiring",
  },
};

export default async function InsightsPage() {
  const groups = await computeInsights();

  return (
    <div className="space-y-6">
      <PageHeader
        title="Insights"
        description="Operational risks computed live from your data — overdue work, low stock and pending requests."
      />

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {groups.map((group) => {
          const meta = STAT_META[group.key];
          const count = group.items.length;
          return (
            <StatCard
              key={group.key}
              label={group.title}
              value={count}
              hint={count > 0 ? group.description : meta.clear}
              tone={count > 0 ? meta.tone : "default"}
              icon={meta.icon}
            />
          );
        })}
      </div>

      <p className="text-xs text-muted-foreground">
        These insights are rule-based, recalculated from your live data — no
        external AI. Overdue = past its due date and not done · Low stock = at or
        below reorder level · Expiring = nearing its expiry date · Requests =
        purchase requests not yet actioned · Stalled orders = placed but past
        expected delivery.
      </p>

      <InsightsView groups={groups} />
    </div>
  );
}
