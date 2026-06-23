import { Landmark, Scale, HandCoins, Building2 } from "lucide-react";

import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { listGrants, grantStats } from "@/lib/domain/grants";
import {
  listProviders,
  listReimbursements,
  reimbursementStats,
  listReimbursableTransactions,
} from "@/lib/domain/reimbursements";
import { formatINR } from "@/lib/utils";
import { GrantsView } from "@/components/grants/grants-view";

export const dynamic = "force-dynamic";

export default async function GrantsPage() {
  const [
    grants,
    gStats,
    providers,
    reimbursements,
    rStats,
    transactions,
  ] = await Promise.all([
    listGrants(),
    grantStats(),
    listProviders(),
    listReimbursements(),
    reimbursementStats(),
    listReimbursableTransactions(),
  ]);

  const trackedOnly = gStats.total - gStats.reflected;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Grants & Reimbursements"
        description="Grants funding and expense reimbursements by provider"
      />

      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          label="Total grants"
          value={formatINR(gStats.total)}
          hint={`${gStats.count} grant${gStats.count === 1 ? "" : "s"} on record`}
          icon={<Landmark className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="Reflected in balance"
          value={formatINR(gStats.reflected)}
          hint={
            trackedOnly > 0
              ? `${formatINR(trackedOnly)} tracked here only`
              : "All grants add to your balance"
          }
          icon={<Scale className="h-4 w-4" />}
        />
        <StatCard
          label="Total reimbursed"
          value={formatINR(rStats.total)}
          hint={`${rStats.count} reimbursement${rStats.count === 1 ? "" : "s"} received`}
          icon={<HandCoins className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Providers"
          value={providers.length}
          hint="Sources of reimbursement"
          icon={<Building2 className="h-4 w-4" />}
        />
      </div>

      <GrantsView
        grants={grants}
        providers={providers}
        reimbursements={reimbursements}
        reimbursementStats={rStats}
        transactions={transactions}
      />
    </div>
  );
}
