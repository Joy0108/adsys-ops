import { ClipboardList, Boxes, PackageCheck, IndianRupee } from "lucide-react";

import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import {
  listPurchaseRequests,
  listOrders,
  listVendors,
  procurementStats,
} from "@/lib/domain/procurement";
import { listDepartments } from "@/lib/domain/lookups";
import { listInventoryOptions, listCategories } from "@/lib/domain/inventory";
import { attachmentCounts } from "@/lib/domain/attachments";
import { formatINR } from "@/lib/utils";
import { ProcurementTabs } from "@/components/procurement/procurement-tabs";

export const dynamic = "force-dynamic";

const VALID_TABS = new Set(["requests", "orders", "vendors"]);

export default async function ProcurementPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const rawTab = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const newParam = Array.isArray(sp.new) ? sp.new[0] : sp.new;

  let tab = rawTab && VALID_TABS.has(rawTab) ? rawTab : "requests";
  // If auto-opening a particular create flow, switch to the relevant tab.
  if (newParam === "order") tab = "orders";
  if (newParam === "request") tab = "requests";

  const [
    requests,
    orders,
    vendors,
    proc,
    departments,
    inventoryOptions,
    categories,
  ] = await Promise.all([
    listPurchaseRequests(),
    listOrders(),
    listVendors(),
    procurementStats(),
    listDepartments(),
    listInventoryOptions(),
    listCategories(),
  ]);

  const requestIds = requests.map((r) => r.id);
  const countsMap = await attachmentCounts("purchase_request", requestIds);
  const attachmentCountsObj: Record<string, number> = {};
  for (const [id, n] of countsMap.entries()) attachmentCountsObj[id] = n;

  const deptOptions = departments.map((d) => ({ id: d.id, name: d.name }));
  const vendorOptions = vendors.map((v) => ({ id: v.id, name: v.name }));

  return (
    <div>
      <PageHeader
        title="Procurement"
        description="Request → Review → Order → Delivery"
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
          label="Active orders"
          value={proc.activeOrders}
          hint={`${proc.totalOrders} purchase orders`}
          icon={<Boxes className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="Delivered"
          value={proc.delivered}
          hint="pushed to inventory"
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
        departments={deptOptions}
        vendorOptions={vendorOptions}
        inventoryOptions={inventoryOptions}
        categories={categories}
        attachmentCounts={attachmentCountsObj}
        defaultTab={tab}
        autoOpenRequest={newParam === "request"}
        autoOpenOrder={newParam === "order"}
      />
    </div>
  );
}
