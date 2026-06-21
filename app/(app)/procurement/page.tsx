import { ClipboardList, Boxes, PackageCheck, IndianRupee } from "lucide-react";

import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  listPurchaseRequests,
  listPurchaseOrders,
  listVendors,
  listItemsMaster,
  procurementStats,
} from "@/lib/domain/procurement";
import { listDepartments } from "@/lib/domain/lookups";
import { formatINR } from "@/lib/utils";
import { ProcurementTabs } from "@/components/procurement/procurement-tabs";
import { RequestCreateDialog } from "@/components/procurement/request-create-dialog";

export const dynamic = "force-dynamic";

const VALID_TABS = new Set(["requests", "orders", "vendors", "items"]);

export default async function ProcurementPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawTab = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : "requests";
  const newParam = Array.isArray(sp.new) ? sp.new[0] : sp.new;
  const autoOpen = newParam === "request";

  const [requests, orders, vendors, items, proc, departments] =
    await Promise.all([
      listPurchaseRequests(),
      listPurchaseOrders(),
      listVendors(),
      listItemsMaster(),
      procurementStats(),
      listDepartments(),
    ]);

  const deptOptions = departments.map((d) => ({ id: d.id, name: d.name }));

  return (
    <div>
      <PageHeader
        title="Procurement"
        description="Request → Review → Approval → PO → Delivery"
        actions={<RequestCreateDialog departments={deptOptions} />}
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Pending requests"
          value={proc.pendingRequests}
          hint={`${proc.totalRequests} total`}
          icon={<ClipboardList className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label="Active POs"
          value={proc.activePOs}
          hint={`${proc.totalPOs} purchase orders`}
          icon={<Boxes className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="Delivered"
          value={proc.delivered}
          hint="completed deliveries"
          icon={<PackageCheck className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Total spend"
          value={formatINR(proc.totalSpend)}
          hint={`across ${proc.topVendors.length} vendors`}
          icon={<IndianRupee className="h-4 w-4" />}
          tone="info"
        />
      </div>

      <ProcurementTabs
        requests={requests}
        orders={orders}
        vendors={vendors}
        items={items}
        departments={deptOptions}
        defaultTab={tab}
      />

      {autoOpen && (
        <AutoOpenRequestDialog departments={deptOptions} />
      )}
    </div>
  );
}

function AutoOpenRequestDialog({
  departments,
}: {
  departments: { id: string; name: string }[];
}) {
  // Renders an already-open dialog when ?new=request is present.
  return (
    <RequestCreateDialog
      departments={departments}
      defaultOpen
      trigger={<span className="hidden" aria-hidden />}
    />
  );
}
