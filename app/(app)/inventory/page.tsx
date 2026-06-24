import {
  listInventory,
  listCategories,
  listAlerts,
  inventoryStats,
  listInventoryOptions,
  listWithdrawals,
} from "@/lib/domain/inventory";
import { listDepartments } from "@/lib/domain/lookups";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { Button } from "@/components/ui/button";
import { InventoryTabs } from "@/components/inventory/inventory-tabs";
import { ItemDialog } from "@/components/inventory/item-dialog";
import { WithdrawalDialog } from "@/components/inventory/withdrawal-dialog";
import {
  Boxes,
  PackageMinus,
  CalendarClock,
  TriangleAlert,
  BellRing,
  Plus,
} from "lucide-react";

export const dynamic = "force-dynamic";

export default async function InventoryPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const pick = (v: string | string[] | undefined) =>
    Array.isArray(v) ? v[0] : v;

  const tabParam = pick(sp.tab);
  const tab =
    tabParam === "alerts"
      ? "alerts"
      : tabParam === "withdrawals"
        ? "withdrawals"
        : "items";
  const category = pick(sp.category);
  const department = pick(sp.department);
  const q = pick(sp.q);
  const newParam = pick(sp.new);
  const autoOpenWithdrawal = newParam === "withdrawal";
  const autoOpenItem = newParam === "item";

  const [items, categories, departments, alerts, inv, options, withdrawals] =
    await Promise.all([
      listInventory({
        category: category || undefined,
        departmentId: department || undefined,
        q: q || undefined,
      }),
      listCategories(),
      listDepartments(),
      listAlerts(true),
      inventoryStats(),
      listInventoryOptions(),
      listWithdrawals(),
    ]);

  const departmentOptions = departments.map((d) => ({
    id: d.id,
    name: d.name,
  }));

  return (
    <div>
      <PageHeader
        title="Inventory"
        description="Rack stock, reorder levels and expiry"
        actions={
          <>
            <WithdrawalDialog
              items={options}
              trigger={
                <Button variant="outline" size="sm">
                  <PackageMinus className="mr-1.5 h-4 w-4" />
                  Log Withdrawal
                </Button>
              }
            />
            <ItemDialog
              departments={departmentOptions}
              trigger={
                <Button size="sm">
                  <Plus className="mr-1.5 h-4 w-4" />
                  New Item
                </Button>
              }
            />
          </>
        }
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
        withdrawals={withdrawals}
        categories={categories}
        departments={departmentOptions}
        defaultTab={tab}
        defaultCategory={category ?? null}
        defaultDepartment={department ?? null}
      />

      {/* Auto-open dialogs driven by ?new= */}
      {autoOpenWithdrawal && (
        <WithdrawalDialog
          items={options}
          defaultOpen
          trigger={<span className="hidden" aria-hidden />}
        />
      )}
      {autoOpenItem && (
        <ItemDialog
          departments={departmentOptions}
          defaultOpen
          trigger={<span className="hidden" aria-hidden />}
        />
      )}
    </div>
  );
}
