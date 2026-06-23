import { Activity as ActivityIcon, Clock } from "lucide-react";

import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { listActivity, activityStats } from "@/lib/domain/activity";
import { ActivityFeed } from "@/components/activity/activity-feed";

export const dynamic = "force-dynamic";

export default async function ActivityPage() {
  const [rows, stats] = await Promise.all([listActivity(150), activityStats()]);

  return (
    <div>
      <PageHeader
        title="Activity"
        description="Every change across the system — who made it and when"
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total events"
          value={stats.total}
          hint="in the audit trail"
          icon={<ActivityIcon className="h-4 w-4" />}
        />
        <StatCard
          label="Last 24h"
          value={stats.last24h}
          hint="changes in the past day"
          icon={<Clock className="h-4 w-4" />}
          tone="info"
        />
      </div>

      <ActivityFeed rows={rows} />
    </div>
  );
}
