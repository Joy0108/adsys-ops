import "server-only";
import { listWorkItems, workItemStats } from "./work-items";
import { procurementStats } from "./procurement";
import { inventoryStats, listAlerts } from "./inventory";
import { approvalStats, listApprovals } from "./approvals";
import { aiStats } from "./ai-events";

export type Insight = {
  kind: "delay" | "inventory" | "approval" | "procurement";
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  href: string;
};

export async function getDashboardSummary() {
  const [work, proc, inv, appr, ai, items, alerts, approvals] = await Promise.all([
    workItemStats(),
    procurementStats(),
    inventoryStats(),
    approvalStats(),
    aiStats(),
    listWorkItems(),
    listAlerts(true),
    listApprovals(),
  ]);

  // Build AI-style insights from the live data
  const insights: Insight[] = [];

  const overdue = items
    .filter((i) => i.delayDays != null && i.delayDays > 0)
    .sort((a, b) => (b.delayDays ?? 0) - (a.delayDays ?? 0));
  if (overdue.length) {
    insights.push({
      kind: "delay",
      severity: overdue[0].delayDays! > 7 ? "high" : "medium",
      title: `${overdue.length} task${overdue.length > 1 ? "s" : ""} overdue`,
      detail: `Worst: “${overdue[0].title}” +${overdue[0].delayDays}d (${overdue[0].departmentName ?? "—"}).`,
      href: "/tasks?status=delayed",
    });
  }

  for (const a of alerts.slice(0, 3)) {
    insights.push({
      kind: "inventory",
      severity: a.severity === "high" ? "high" : "medium",
      title: a.type === "expiry" ? "Expiry risk" : "Stock running low",
      detail: a.message,
      href: "/inventory?tab=alerts",
    });
  }

  const breached = approvals.filter((a) => a.breached || a.status === "escalated");
  for (const b of breached.slice(0, 2)) {
    insights.push({
      kind: "approval",
      severity: "high",
      title: "Approval SLA breached",
      detail: `${b.entityLabel ?? "Approval"} pending past its deadline.`,
      href: "/approvals",
    });
  }

  if (proc.pendingRequests > 0) {
    insights.push({
      kind: "procurement",
      severity: proc.pendingRequests > 3 ? "medium" : "low",
      title: `${proc.pendingRequests} purchase request${proc.pendingRequests > 1 ? "s" : ""} awaiting review`,
      detail: "Move them through the pipeline before they stall.",
      href: "/procurement",
    });
  }

  const order = { high: 0, medium: 1, low: 2 } as const;
  insights.sort((a, b) => order[a.severity] - order[b.severity]);

  return { work, proc, inv, appr, ai, insights };
}
