import { Building2, CheckCircle2, IndianRupee, Timer } from "lucide-react";

import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  vendorsWithStats,
  vendorOutstanding,
  getVendorDetail,
} from "@/lib/domain/vendors";
import { formatINR } from "@/lib/utils";
import { VendorsView } from "@/components/vendors/vendors-view";
import { VendorDialog } from "@/components/vendors/vendor-dialog";

export const dynamic = "force-dynamic";

export default async function VendorsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const id = Array.isArray(sp.id) ? sp.id[0] : sp.id;

  const [vendors, owed, detail] = await Promise.all([
    vendorsWithStats(),
    vendorOutstanding(),
    id ? getVendorDetail(id) : Promise.resolve(null),
  ]);

  const total = vendors.length;
  const active = vendors.filter((v) => v.status === "active").length;
  const totalOutstanding = vendors.reduce((s, v) => s + v.outstanding, 0);
  const leadTimes = vendors
    .map((v) => v.avgLeadTime)
    .filter((n): n is number => n != null);
  const avgLead = leadTimes.length
    ? Math.round(leadTimes.reduce((a, b) => a + b, 0) / leadTimes.length)
    : null;

  return (
    <div>
      <PageHeader
        title="Vendors"
        description="Vendor management, payments owed and lead-time analysis"
        actions={<VendorDialog mode="create" />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Total vendors"
          value={total}
          hint="in the supplier book"
          icon={<Building2 className="h-4 w-4" />}
        />
        <StatCard
          label="Active"
          value={active}
          hint={`${total - active} onboarding / inactive`}
          icon={<CheckCircle2 className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Total outstanding"
          value={formatINR(totalOutstanding)}
          hint="across all vendors"
          icon={<IndianRupee className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label="Avg lead time"
          value={avgLead != null ? `${avgLead} days` : "—"}
          hint="order to delivery"
          icon={<Timer className="h-4 w-4" />}
          tone="info"
        />
      </div>

      <VendorsView
        vendors={vendors}
        owed={owed}
        selectedId={id ?? null}
        detail={detail}
      />
    </div>
  );
}
