import { ListChecks, Loader2, AlertTriangle, CheckCircle2 } from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  groupByDepartment,
  workItemStats,
} from "@/lib/domain/work-items";
import { listDepartments, listUserOptions } from "@/lib/domain/lookups";
import { TaskBoard } from "@/components/tasks/task-board";
import { TaskCreateDialog } from "@/components/tasks/task-create-dialog";

export default async function TasksPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const status = typeof sp.status === "string" ? sp.status : undefined;
  const q = typeof sp.q === "string" ? sp.q : undefined;
  const view = sp.view === "kanban" ? "kanban" : "list";
  const autoOpen = sp.new === "1";

  const [groups, stats, departments, users] = await Promise.all([
    groupByDepartment({ status, q }),
    workItemStats(),
    listDepartments(),
    listUserOptions(),
  ]);

  return (
    <div>
      <PageHeader
        title="Tasks"
        description="Work items across departments — Slack and manual"
        actions={
          <TaskCreateDialog
            departments={departments}
            users={users}
            autoOpen={autoOpen}
          />
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard
          label="Open"
          value={stats.open}
          hint={`${stats.total} total`}
          icon={<ListChecks className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="In Progress"
          value={stats.inProgress}
          hint="being worked on"
          icon={<Loader2 className="h-4 w-4" />}
          tone="default"
        />
        <StatCard
          label="Delayed"
          value={stats.delayed}
          hint="past due or blocked"
          icon={<AlertTriangle className="h-4 w-4" />}
          tone={stats.delayed > 0 ? "destructive" : "default"}
        />
        <StatCard
          label="Completion"
          value={`${stats.completionRate}%`}
          hint={`${stats.done} done`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
      </div>

      <TaskBoard
        groups={groups}
        stats={stats}
        departments={departments}
        users={users}
        defaultView={view}
      />
    </div>
  );
}
