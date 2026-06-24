"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { formatDistanceToNow } from "date-fns";
import {
  Search,
  Package,
  ShieldCheck,
  MapPin,
  Clock,
  Pencil,
  ArrowUp,
  ArrowDown,
  ChevronsUpDown,
} from "lucide-react";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExpiryBadge, AlertTypeBadge } from "@/components/shared/badges";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { ImportCsvDialog } from "@/components/shared/import-csv-dialog";
import { importInventoryAction } from "@/app/(app)/inventory/actions";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import {
  ItemDialog,
  type ItemDialogItem,
  type DepartmentOption,
} from "@/components/inventory/item-dialog";
import { resolveAlertAction } from "@/app/(app)/inventory/actions";
import { WithdrawalLog, type WithdrawalRow } from "@/components/inventory/withdrawal-log";

type ExpiryTier = "red" | "amber" | "green" | "none";

export type InventoryItemRow = {
  id: string;
  sku: string | null;
  name: string;
  category: string | null;
  departmentId: string | null;
  departmentName: string | null;
  location: string | null;
  unit: string | null;
  packSize: string | null;
  baseStock: number;
  onHand: number;
  reorderLevel: number | null;
  expiryDate: string | null;
  createdAt: Date | string;
  expiry: ExpiryTier;
  isLow: boolean;
};

export type AlertRow = {
  id: string;
  type: string | null;
  severity: string | null;
  daysToStockout: number | null;
  message: string | null;
  status: string | null;
  createdAt: Date | string;
  itemName: string | null;
  itemId: string | null;
  location: string | null;
};

const SEVERITY_DOT: Record<string, string> = {
  high: "bg-destructive",
  medium: "bg-warning",
  low: "bg-info",
};

const ALL_DEPTS = "__all__";

type SortKey = "name" | "onHand" | "expiry" | "category" | "department";
type SortDir = "asc" | "desc";

// Rank for sorting: critical expiry & low stock float to the top.
function itemRank(i: InventoryItemRow): number {
  let r = 0;
  if (i.isLow) r -= 2;
  if (i.expiry === "red") r -= 2;
  else if (i.expiry === "amber") r -= 1;
  return r;
}

// Smaller = closer to expiry (so ascending puts critical first).
const EXPIRY_ORDER: Record<ExpiryTier, number> = {
  red: 0,
  amber: 1,
  green: 2,
  none: 3,
};

function compareBy(key: SortKey, a: InventoryItemRow, b: InventoryItemRow): number {
  switch (key) {
    case "name":
      return a.name.localeCompare(b.name);
    case "onHand":
      return a.onHand - b.onHand;
    case "expiry":
      return EXPIRY_ORDER[a.expiry] - EXPIRY_ORDER[b.expiry];
    case "category":
      return (a.category ?? "").localeCompare(b.category ?? "");
    case "department":
      return (a.departmentName ?? "").localeCompare(b.departmentName ?? "");
    default:
      return 0;
  }
}

function toDialogItem(i: InventoryItemRow): ItemDialogItem {
  return {
    id: i.id,
    name: i.name,
    sku: i.sku,
    category: i.category,
    departmentId: i.departmentId,
    location: i.location,
    unit: i.unit,
    packSize: i.packSize,
    onHand: i.onHand,
    reorderLevel: i.reorderLevel,
    expiryDate: i.expiryDate,
  };
}

export function InventoryTabs({
  items,
  alerts,
  withdrawals,
  categories,
  departments,
  defaultTab = "items",
  defaultCategory = null,
  defaultDepartment = null,
}: {
  items: InventoryItemRow[];
  alerts: AlertRow[];
  withdrawals: WithdrawalRow[];
  categories: string[];
  departments: DepartmentOption[];
  defaultTab?: "items" | "alerts" | "withdrawals";
  defaultCategory?: string | null;
  defaultDepartment?: string | null;
}) {
  const [tab, setTab] = React.useState<string>(defaultTab);
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<string | null>(defaultCategory);
  const [department, setDepartment] = React.useState<string>(
    defaultDepartment ?? ALL_DEPTS,
  );
  // null sortKey = default "low / critical first" ranking.
  const [sortKey, setSortKey] = React.useState<SortKey | null>(null);
  const [sortDir, setSortDir] = React.useState<SortDir>("asc");

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortKey(key);
      setSortDir("asc");
    }
  }

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const base = items
      .filter((i) => (category ? i.category === category : true))
      .filter((i) =>
        department === ALL_DEPTS ? true : i.departmentId === department,
      )
      .filter((i) =>
        q
          ? i.name.toLowerCase().includes(q) ||
            (i.sku ?? "").toLowerCase().includes(q) ||
            (i.location ?? "").toLowerCase().includes(q) ||
            (i.departmentName ?? "").toLowerCase().includes(q)
          : true,
      )
      .slice();

    if (sortKey === null) {
      // Default: low / critical first, then name.
      return base.sort(
        (a, b) => itemRank(a) - itemRank(b) || a.name.localeCompare(b.name),
      );
    }

    const dir = sortDir === "asc" ? 1 : -1;
    return base.sort(
      (a, b) => compareBy(sortKey, a, b) * dir || a.name.localeCompare(b.name),
    );
  }, [items, query, category, department, sortKey, sortDir]);

  const csvColumns = [
    { key: "name", label: "Name", get: (r: InventoryItemRow) => r.name },
    { key: "sku", label: "SKU", get: (r: InventoryItemRow) => r.sku ?? "" },
    {
      key: "category",
      label: "Category",
      get: (r: InventoryItemRow) => r.category ?? "",
    },
    {
      key: "department",
      label: "Department",
      get: (r: InventoryItemRow) => r.departmentName ?? "",
    },
    {
      key: "location",
      label: "Location",
      get: (r: InventoryItemRow) => r.location ?? "",
    },
    { key: "onHand", label: "On hand", get: (r: InventoryItemRow) => r.onHand },
    {
      key: "reorderLevel",
      label: "Reorder",
      get: (r: InventoryItemRow) => r.reorderLevel ?? "",
    },
    {
      key: "expiryDate",
      label: "Expiry",
      get: (r: InventoryItemRow) => r.expiryDate ?? "",
    },
    { key: "unit", label: "Unit", get: (r: InventoryItemRow) => r.unit ?? "" },
  ];

  return (
    <Tabs value={tab} onValueChange={setTab} className="w-full">
      <TabsList>
        <TabsTrigger value="items">Items</TabsTrigger>
        <TabsTrigger value="alerts">
          Alerts
          {alerts.length > 0 && (
            <span className="ml-1.5 rounded-full bg-warning/20 px-1.5 text-[10px] font-semibold text-warning">
              {alerts.length}
            </span>
          )}
        </TabsTrigger>
        <TabsTrigger value="withdrawals">Withdrawals</TabsTrigger>
      </TabsList>

      {/* ITEMS */}
      <TabsContent value="items">
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 border-b p-3">
            <div className="relative min-w-[220px] flex-1">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search items, SKU, location or department…"
                className="pl-8"
              />
            </div>

            <Select
              value={category ?? ALL_DEPTS}
              onValueChange={(v) => setCategory(v === ALL_DEPTS ? null : v)}
            >
              <SelectTrigger className="w-[170px]">
                <SelectValue placeholder="All categories" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_DEPTS}>All categories</SelectItem>
                {categories.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <Select value={department} onValueChange={setDepartment}>
              <SelectTrigger className="w-[180px]">
                <SelectValue placeholder="All departments" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ALL_DEPTS}>All departments</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>

            <ExportCsvButton
              filename="inventory"
              columns={csvColumns}
              rows={filtered}
            />
            <ImportCsvDialog
              title="Import inventory"
              description="Add inventory items from a CSV. Department is matched by name."
              templateHeaders={["Name", "SKU", "Category", "Department", "Location", "Unit", "Pack size", "On hand", "Reorder level", "Expiry date"]}
              sampleRow={{ Name: "Methylene Blue", SKU: "AM/RM/KIT/002", Category: "Bio Chem", Department: "Lab", Location: "Rack 1", Unit: "25 gm", "On hand": "3", "Reorder level": "1", "Expiry date": "2027-11-30" }}
              action={importInventoryAction}
              label="Import"
            />
          </div>

          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Package className="h-6 w-6" />}
                title="No items match"
                description="Try a different search or clear the filters."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <SortableHead
                    label="Item"
                    sortKey="name"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                  <SortableHead
                    label="Department"
                    sortKey="department"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                  <TableHead>Location</TableHead>
                  <SortableHead
                    label="On hand"
                    sortKey="onHand"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                    align="right"
                  />
                  <TableHead className="text-right">Reorder at</TableHead>
                  <SortableHead
                    label="Expiry"
                    sortKey="expiry"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                  <SortableHead
                    label="Category"
                    sortKey="category"
                    activeKey={sortKey}
                    dir={sortDir}
                    onSort={toggleSort}
                  />
                  <TableHead className="w-0 text-right">Edit</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell>
                      <div className="font-medium">{i.name}</div>
                      {i.sku && (
                        <div className="font-mono text-[11px] text-muted-foreground">
                          {i.sku}
                        </div>
                      )}
                    </TableCell>
                    <TableCell>
                      {i.departmentName ? (
                        <Badge variant="muted">{i.departmentName}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {i.location ?? "—"}
                    </TableCell>
                    <TableCell className="text-right">
                      <div className="flex items-center justify-end gap-2">
                        <span className="font-semibold tabular-nums">
                          {i.onHand}
                        </span>
                        {i.isLow && (
                          <Badge variant="destructive" className="text-[10px]">
                            Low
                          </Badge>
                        )}
                      </div>
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {i.reorderLevel ?? "—"}
                    </TableCell>
                    <TableCell>
                      <ExpiryBadge date={i.expiryDate} />
                    </TableCell>
                    <TableCell>
                      {i.category ? (
                        <Badge variant="muted">{i.category}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-right">
                      <ItemDialog
                        item={toDialogItem(i)}
                        departments={departments}
                        trigger={
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-muted-foreground hover:text-foreground"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                            <span className="sr-only">Edit {i.name}</span>
                          </Button>
                        }
                      />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </Card>
      </TabsContent>

      {/* ALERTS */}
      <TabsContent value="alerts">
        {alerts.length === 0 ? (
          <EmptyState
            icon={<ShieldCheck className="h-6 w-6" />}
            title="All clear"
            description="No open inventory alerts right now."
          />
        ) : (
          <div className="flex flex-col gap-2">
            {alerts.map((a) => (
              <AlertCard key={a.id} alert={a} />
            ))}
          </div>
        )}
      </TabsContent>

      {/* WITHDRAWALS */}
      <TabsContent value="withdrawals">
        <WithdrawalLog withdrawals={withdrawals} departments={departments} />
      </TabsContent>
    </Tabs>
  );
}

function SortableHead({
  label,
  sortKey,
  activeKey,
  dir,
  onSort,
  align = "left",
}: {
  label: string;
  sortKey: SortKey;
  activeKey: SortKey | null;
  dir: SortDir;
  onSort: (key: SortKey) => void;
  align?: "left" | "right";
}) {
  const active = activeKey === sortKey;
  return (
    <TableHead className={align === "right" ? "text-right" : undefined}>
      <button
        type="button"
        onClick={() => onSort(sortKey)}
        className={cn(
          "inline-flex items-center gap-1 transition-colors hover:text-foreground",
          align === "right" && "flex-row-reverse",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
        {active ? (
          dir === "asc" ? (
            <ArrowUp className="h-3.5 w-3.5" />
          ) : (
            <ArrowDown className="h-3.5 w-3.5" />
          )
        ) : (
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
        )}
      </button>
    </TableHead>
  );
}

function AlertCard({ alert }: { alert: AlertRow }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function onResolve() {
    startTransition(async () => {
      try {
        await resolveAlertAction(alert.id);
        toast.success("Alert resolved.");
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to resolve alert.");
      }
    });
  }

  const created =
    alert.createdAt != null
      ? formatDistanceToNow(new Date(alert.createdAt), { addSuffix: true })
      : null;

  return (
    <Card className="flex flex-wrap items-start justify-between gap-3 p-4">
      <div className="flex min-w-0 items-start gap-3">
        <span
          className={cn(
            "mt-1.5 h-2 w-2 shrink-0 rounded-full",
            SEVERITY_DOT[alert.severity ?? ""] ?? "bg-muted-foreground",
          )}
          aria-hidden
        />
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <AlertTypeBadge value={alert.type} />
            {alert.itemName && (
              <span className="text-sm font-medium">{alert.itemName}</span>
            )}
          </div>
          {alert.message && (
            <p className="mt-1 text-sm text-muted-foreground">{alert.message}</p>
          )}
          <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            {alert.location && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3 w-3" />
                {alert.location}
              </span>
            )}
            {alert.daysToStockout != null && (
              <span>~{alert.daysToStockout}d to stock-out</span>
            )}
            {created && (
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3 w-3" />
                {created}
              </span>
            )}
          </div>
        </div>
      </div>
      <Button
        variant="outline"
        size="sm"
        onClick={onResolve}
        disabled={pending}
        className="shrink-0"
      >
        {pending ? "Resolving…" : "Resolve"}
      </Button>
    </Card>
  );
}
