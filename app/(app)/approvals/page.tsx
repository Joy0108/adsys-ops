import { Clock, Flame, CheckCircle2, ShieldCheck } from "lucide-react";

import { getCurrentUser } from "@/lib/auth/session";
import { can } from "@/lib/auth/rbac";
import { listApprovals, approvalStats } from "@/lib/domain/approvals";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { ApprovalsList } from "@/components/approvals/approvals-list";

export default async function ApprovalsPage() {
  const [items, stats, user] = await Promise.all([
    listApprovals(),
    approvalStats(),
    getCurrentUser(),
  ]);

  const canApprove = user ? can(user.role, "approvals", "approve") : false;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Approvals"
        description="Pending sign-offs and SLA tracking"
      />

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Pending"
          value={stats.pending}
          hint="Awaiting a decision"
          icon={<Clock className="size-4" />}
          tone="warning"
        />
        <StatCard
          label="Escalated / Breached"
          value={stats.escalated}
          hint="Past SLA or escalated"
          icon={<Flame className="size-4" />}
          tone="destructive"
        />
        <StatCard
          label="Approved"
          value={stats.approved}
          hint="Signed off"
          icon={<CheckCircle2 className="size-4" />}
          tone="success"
        />
        <StatCard
          label="Total"
          value={stats.total}
          hint="All requests"
          icon={<ShieldCheck className="size-4" />}
          tone="info"
        />
      </div>

      <ApprovalsList items={items} canApprove={canApprove} />
    </div>
  );
}
