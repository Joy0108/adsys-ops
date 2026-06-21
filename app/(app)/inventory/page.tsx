import {
  listInventory,
  listCategories,
  listAlerts,
  inventoryStats,
} from "@/lib/domain/inventory";
import { listUserOptions } from "@/lib/domain/lookups";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";
import { Boxes, PackageMinus, CalendarClock, TriangleAlert, BellRing } from "lucide-react";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);

  const tab = pick(sp.tab) === "alerts" ? "alerts" : "items";
  const category = pick(sp.category);
  const q = pick(sp.q);
  const autoOpen = pick(sp.new) === "withdrawal";

  const [items, categories, alerts, inv, users] = await Promise.all([
    listInventory({ category: category || undefined, q: q || undefined }),
    listCategories(),
    listAlerts(true),
    inventoryStats(),
    listUserOptions(),
  ]);

  return (
    <div>
      <PageHeader
        title="Inventory"
        description="Rack stock, reorder levels and expiry"
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        <StatCard
          label="Total items"
          value={inv.totalItems}
          icon={<Boxes className="h-4 w-4" />}
        />
        <StatCard
          label="Low / at reorder"
          value={inv.low}
          tone="warning"
          hint="At or below reorder level"
          icon={<PackageMinus className="h-4 w-4" />}
        />
        <StatCard
          label="Expiring soon"
          value={inv.expiringSoon}
          tone="warning"
          hint="Within 1 year"
          icon={<CalendarClock className="h-4 w-4" />}
        />
        <StatCard
          label="Critical expiry"
          value={inv.critical}
          tone="destructive"
          hint="Under 90 days"
          icon={<TriangleAlert className="h-4 w-4" />}
        />
        <StatCard
          label="Open alerts"
          value={inv.openAlerts}
          tone={inv.openAlerts > 0 ? "warning" : "default"}
          icon={<BellRing className="h-4 w-4" />}
        />
      </div>

      <InventoryTabs
        items={items}
        alerts={alerts}
        categories={categories}
        users={users}
        defaultTab={tab}
        defaultCategory={category ?? null}
        autoOpenWithdrawal={autoOpen}
      />
    </div>
  );
}
