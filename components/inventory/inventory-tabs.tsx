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
import { ExpiryBadge, AlertTypeBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import {
  ItemDialog,
  type ItemDialogItem,
} from "@/components/inventory/item-dialog";
import { resolveAlertAction } from "@/app/(app)/inventory/actions";

type ExpiryTier = "red" | "amber" | "green" | "none";

export type InventoryItemRow = {
  id: string;
  sku: string | null;
  name: string;
  category: string | null;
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

// Rank for sorting: critical expiry & low stock float to the top.
function itemRank(i: InventoryItemRow): number {
  let r = 0;
  if (i.isLow) r -= 2;
  if (i.expiry === "red") r -= 2;
  else if (i.expiry === "amber") r -= 1;
  return r;
}

function toDialogItem(i: InventoryItemRow): ItemDialogItem {
  return {
    id: i.id,
    name: i.name,
    sku: i.sku,
    category: i.category,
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
  categories,
  defaultTab = "items",
  defaultCategory = null,
}: {
  items: InventoryItemRow[];
  alerts: AlertRow[];
  categories: string[];
  defaultTab?: "items" | "alerts";
  defaultCategory?: string | null;
}) {
  const [tab, setTab] = React.useState<string>(defaultTab);
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<string | null>(defaultCategory);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((i) => (category ? i.category === category : true))
      .filter((i) =>
        q
          ? i.name.toLowerCase().includes(q) ||
            (i.sku ?? "").toLowerCase().includes(q) ||
            (i.location ?? "").toLowerCase().includes(q)
          : true,
      )
      .slice()
      .sort((a, b) => itemRank(a) - itemRank(b) || a.name.localeCompare(b.name));
  }, [items, query, category]);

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
                placeholder="Search items, SKU or location…"
                className="pl-8"
              />
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <CategoryChip
                label="All"
                active={category === null}
                onClick={() => setCategory(null)}
              />
              {categories.map((c) => (
                <CategoryChip
                  key={c}
                  label={c}
                  active={category === c}
                  onClick={() => setCategory(c)}
                />
              ))}
            </div>
          </div>

          {filtered.length === 0 ? (
            <div className="p-6">
              <EmptyState
                icon={<Package className="h-6 w-6" />}
                title="No items match"
                description="Try a different search or clear the category filter."
              />
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-right">On hand</TableHead>
                  <TableHead className="text-right">Reorder at</TableHead>
                  <TableHead>Expiry</TableHead>
                  <TableHead>Pack</TableHead>
                  <TableHead>Category</TableHead>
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
                    <TableCell className="text-muted-foreground">
                      {i.packSize || i.unit
                        ? [i.packSize, i.unit].filter(Boolean).join(" · ")
                        : "—"}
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
    </Tabs>
  );
}

function CategoryChip({
  label,
  active,
  onClick,
}: {
  label: string;
  active: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        "rounded-full border px-3 py-1 text-xs font-medium transition-colors",
        active
          ? "border-transparent bg-primary text-primary-foreground"
          : "bg-background text-muted-foreground hover:bg-accent hover:text-accent-foreground",
      )}
    >
      {label}
    </button>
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
