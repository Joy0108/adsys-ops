import { redirect } from "next/navigation";
import { Clock, CheckCircle2, XCircle } from "lucide-react";

import { getCurrentUser } from "@/lib/auth/session";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  listPendingApprovals,
  approvalStats,
} from "@/lib/domain/procurement";
import { ApprovalsList } from "@/components/approvals/approvals-list";

export const dynamic = "force-dynamic";

export default async function ApprovalsPage() {
  const user = await getCurrentUser();
  if (!user?.canApprove) redirect("/dashboard");

  const [pending, stats] = await Promise.all([
    listPendingApprovals(),
    approvalStats(),
  ]);

  return (
    <div>
      <PageHeader
        title="Approvals"
        description="Order sign-offs — approve a draft order before it can be converted to ordered."
      />

      <div className="mb-6 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <StatCard
          label="Pending"
          value={stats.pending}
          hint="awaiting your sign-off"
          icon={<Clock className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label="Approved"
          value={stats.approved}
          hint="cleared to be ordered"
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Rejected"
          value={stats.rejected}
          hint="declined orders"
          icon={<XCircle className="h-4 w-4" />}
          tone="default"
        />
      </div>

      <ApprovalsList orders={pending} />
    </div>
  );
}
