"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  ChevronRight,
  ChevronsUpDown,
  ChevronUp,
  ChevronDown,
  Search,
  Boxes,
  ClipboardList,
  Inbox,
  Trash2,
  Pencil,
  Wallet,
  Info,
} from "lucide-react";
import { toast } from "sonner";

import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { ImportCsvDialog } from "@/components/shared/import-csv-dialog";
import {
  PrStatusBadge,
  PoStatusBadge,
  UrgencyBadge,
} from "@/components/shared/badges";
import { PR_STATUS } from "@/lib/domain/labels";
import { cn, formatINR } from "@/lib/utils";
import { RequestCreateDialog } from "./request-create-dialog";
import { OrderDialog, type EditableOrder } from "./order-dialog";
import { OrderPaymentsDialog } from "./order-payments-dialog";
import { AttachmentsControl } from "./attachments-control";
import {
  advanceRequestAction,
  updateOrderStatusAction,
  deleteOrderAction,
  importOrdersAction,
} from "@/app/(app)/procurement/actions";

// ---------------------------------------------------------------- types
type PR = {
  id: string;
  itemText: string;
  qty: number | null;
  unit: string | null;
  purpose: string | null;
  urgency: string;
  status: string;
  source: string;
  createdAt: Date | string;
  departmentName: string | null;
  requestedByName: string | null;
};

type OrderItem = {
  id: string;
  orderId: string;
  inventoryItemId: string | null;
  itemName: string;
  qty: number;
  unit: string | null;
  unitCost: string | null;
  newCategory: string | null;
  newLocation: string | null;
  newSku: string | null;
  createdInventory: boolean;
};

type Order = {
  id: string;
  poId: string | null;
  vendorId: string | null;
  vendorName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  poDate: string | null;
  expDelivery: string | null;
  deliveredOn: string | null;
  status: string;
  approvalStatus: string | null;
  approvedAt: Date | string | null;
  paymentTerms: string | null;
  pocText: string | null;
  notes: string | null;
  appliedToInventory: boolean;
  createdAt: Date | string;
  items: OrderItem[];
  itemCount: number;
  total: number;
  paid: number;
  remaining: number;
};

type Dept = { id: string; name: string };
type VendorOption = { id: string; name: string };
type InventoryOption = {
  id: string;
  name: string;
  sku?: string | null;
  unit?: string | null;
  location: string | null;
  onHand: number;
};

// requested → in_review → approved → ordered
const PR_FLOW: Record<string, { next: string; label: string } | null> = {
  requested: { next: "in_review", label: "Move to In Review" },
  in_review: { next: "approved", label: "Approve" },
  approved: { next: "ordered", label: "Mark as Ordered" },
  ordered: null,
  rejected: null,
};

const PR_FILTERS = [
  { value: "all", label: "All" },
  { value: "requested", label: "Requested" },
  { value: "in_review", label: "In Review" },
  { value: "approved", label: "Approved" },
  { value: "ordered", label: "Ordered" },
] as const;

const ORDER_STATUSES = [
  { value: "draft", label: "Draft" },
  { value: "ordered", label: "Ordered" },
  { value: "delivered", label: "Delivered" },
  { value: "cancelled", label: "Cancelled" },
];

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return format(parsed, "dd MMM yyyy");
}

function fmtRelative(d: Date | string | null | undefined) {
  if (!d) return "—";
  const parsed = typeof d === "string" ? new Date(d) : d;
  if (Number.isNaN(parsed.getTime())) return "—";
  return formatDistanceToNow(parsed, { addSuffix: true });
}

/** "Gloves xQty box | Reagent x2" — one joined string of name xQty. */
function clubItems(items: OrderItem[]): string {
  return items
    .map((i) => `${i.itemName} x${i.qty}${i.unit ? ` ${i.unit}` : ""}`)
    .join(" | ");
}

/** A draft order is "approved yet?" — shows pending/approved/rejected. Once an
 *  order is ordered/delivered the gate has been cleared, so no badge is shown. */
function ApprovalBadge({ order }: { order: Order }) {
  if (order.status !== "draft") return null;
  const a = order.approvalStatus ?? "pending";
  if (a === "approved")
    return <Badge variant="success">Approved</Badge>;
  if (a === "rejected")
    return <Badge variant="destructive">Rejected</Badge>;
  return <Badge variant="warning">Pending approval</Badge>;
}

/** A draft that hasn't been approved cannot be converted to ordered/delivered. */
function isOrderGated(o: Order) {
  return o.status === "draft" && (o.approvalStatus ?? "pending") !== "approved";
}

// ---------------------------------------------------------------- main
export function ProcurementTabs({
  requests,
  orders,
  departments,
  vendorOptions,
  inventoryOptions,
  categories,
  attachmentCounts,
  defaultTab = "requests",
  autoOpenRequest = false,
  autoOpenOrder = false,
}: {
  requests: PR[];
  orders: Order[];
  departments: Dept[];
  vendorOptions: VendorOption[];
  inventoryOptions: InventoryOption[];
  categories: string[];
  attachmentCounts: Record<string, number>;
  defaultTab?: string;
  autoOpenRequest?: boolean;
  autoOpenOrder?: boolean;
}) {
  const router = useRouter();
  const [tab, setTab] = React.useState(defaultTab);

  React.useEffect(() => {
    setTab(defaultTab);
  }, [defaultTab]);

  function onTabChange(value: string) {
    setTab(value);
    const params = new URLSearchParams(window.location.search);
    params.set("tab", value);
    params.delete("new");
    router.replace(`/procurement?${params.toString()}`, { scroll: false });
  }

  return (
    <Tabs value={tab} onValueChange={onTabChange} className="space-y-4">
      <TabsList>
        <TabsTrigger value="requests">
          <ClipboardList className="mr-1.5 h-4 w-4" />
          Requests
          <Badge variant="muted" className="ml-2">
            {requests.length}
          </Badge>
        </TabsTrigger>
        <TabsTrigger value="orders">
          <Boxes className="mr-1.5 h-4 w-4" />
          Orders
          <Badge variant="muted" className="ml-2">
            {orders.length}
          </Badge>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="requests">
        <RequestsTab
          requests={requests}
          departments={departments}
          attachmentCounts={attachmentCounts}
          autoOpen={autoOpenRequest}
        />
      </TabsContent>
      <TabsContent value="orders">
        <OrdersTab
          orders={orders}
          departments={departments}
          vendorOptions={vendorOptions}
          inventoryOptions={inventoryOptions}
          categories={categories}
          autoOpen={autoOpenOrder}
        />
      </TabsContent>
    </Tabs>
  );
}

// ---------------------------------------------------------------- Requests
function RequestsTab({
  requests,
  departments,
  attachmentCounts,
  autoOpen,
}: {
  requests: PR[];
  departments: Dept[];
  attachmentCounts: Record<string, number>;
  autoOpen: boolean;
}) {
  const router = useRouter();
  const [filter, setFilter] = React.useState<string>("all");
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();

  const counts = React.useMemo(() => {
    const c: Record<string, number> = {};
    for (const r of requests) c[r.status] = (c[r.status] ?? 0) + 1;
    return c;
  }, [requests]);

  const visible = React.useMemo(
    () =>
      filter === "all"
        ? requests
        : requests.filter((r) => r.status === filter),
    [requests, filter],
  );

  function advance(r: PR, next: string) {
    setPendingId(r.id);
    startTransition(async () => {
      const res = await advanceRequestAction(r.id, next);
      setPendingId(null);
      if (res.ok) {
        toast.success(`“${r.itemText}” → ${PR_STATUS[next]?.label ?? next}`);
        router.refresh();
      } else {
        toast.error("Could not update request.");
      }
    });
  }

  function reject(r: PR) {
    setPendingId(r.id);
    startTransition(async () => {
      const res = await advanceRequestAction(r.id, "rejected");
      setPendingId(null);
      if (res.ok) {
        toast.success(`“${r.itemText}” rejected.`);
        router.refresh();
      } else {
        toast.error("Could not update request.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {PR_FILTERS.map((f) => {
            const count =
              f.value === "all" ? requests.length : counts[f.value] ?? 0;
            return (
              <Button
                key={f.value}
                size="sm"
                variant={filter === f.value ? "secondary" : "ghost"}
                onClick={() => setFilter(f.value)}
                className="h-8"
              >
                {f.label}
                <span className="ml-1.5 text-xs text-muted-foreground">
                  {count}
                </span>
              </Button>
            );
          })}
        </div>
        <RequestCreateDialog departments={departments} defaultOpen={autoOpen} />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Inbox className="h-8 w-8" />}
          title="No requests here"
          description={
            filter === "all"
              ? "Raise the first purchase request to start the pipeline."
              : "Nothing in this stage right now."
          }
          action={
            filter === "all" ? (
              <RequestCreateDialog departments={departments} />
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2">
          {visible.map((r) => {
            const flow = PR_FLOW[r.status];
            const rowPending = isPending && pendingId === r.id;
            const canAct = r.status !== "rejected" && r.status !== "ordered";
            return (
              <Card
                key={r.id}
                className={cn(
                  "flex flex-col gap-3 p-4 transition-colors hover:bg-muted/40 sm:flex-row sm:items-center sm:justify-between",
                  rowPending && "opacity-60",
                )}
              >
                <div className="min-w-0 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="truncate font-medium">{r.itemText}</span>
                    <PrStatusBadge value={r.status} />
                    <UrgencyBadge value={r.urgency} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Qty:{" "}
                      <span className="text-foreground">
                        {r.qty != null ? r.qty : "—"}
                        {r.unit ? ` ${r.unit}` : ""}
                      </span>
                    </span>
                    <span className="text-muted-foreground/50">•</span>
                    <span>{r.departmentName ?? "Unassigned dept"}</span>
                    <span className="text-muted-foreground/50">•</span>
                    <span>{r.requestedByName ?? "—"}</span>
                    <span className="text-muted-foreground/50">•</span>
                    <span>{fmtRelative(r.createdAt)}</span>
                  </div>
                  {r.purpose && (
                    <p className="line-clamp-1 text-xs text-muted-foreground">
                      {r.purpose}
                    </p>
                  )}
                </div>

                <div className="flex shrink-0 items-center gap-1 self-start sm:self-center">
                  <AttachmentsControl
                    entityType="purchase_request"
                    entityId={r.id}
                    count={attachmentCounts[r.id] ?? 0}
                  />
                  {canAct ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button
                          size="sm"
                          variant="outline"
                          disabled={rowPending}
                        >
                          Advance
                          <ChevronRight className="ml-1 h-4 w-4" />
                        </Button>
                      </DropdownMenuTrigger>
                      <DropdownMenuContent align="end" className="w-52">
                        <DropdownMenuLabel>Move status</DropdownMenuLabel>
                        {flow ? (
                          <DropdownMenuItem onClick={() => advance(r, flow.next)}>
                            {flow.label}
                          </DropdownMenuItem>
                        ) : (
                          <DropdownMenuItem disabled>
                            No further step
                          </DropdownMenuItem>
                        )}
                        <DropdownMenuSeparator />
                        <DropdownMenuItem
                          className="text-destructive focus:text-destructive"
                          onClick={() => reject(r)}
                        >
                          Reject
                        </DropdownMenuItem>
                      </DropdownMenuContent>
                    </DropdownMenu>
                  ) : (
                    <span className="px-1 text-xs text-muted-foreground">
                      {r.status === "ordered" ? "Ordered" : "Closed"}
                    </span>
                  )}
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ---------------------------------------------------------------- Orders
type SortKey =
  | "poId"
  | "vendorName"
  | "departmentName"
  | "total"
  | "paid"
  | "status"
  | "poDate"
  | "expDelivery";

function SortHeader({
  label,
  field,
  sort,
  onSort,
  className,
}: {
  label: string;
  field: SortKey;
  sort: { key: SortKey; dir: "asc" | "desc" };
  onSort: (k: SortKey) => void;
  className?: string;
}) {
  const active = sort.key === field;
  return (
    <TableHead className={className}>
      <button
        type="button"
        onClick={() => onSort(field)}
        className={cn(
          "inline-flex items-center gap-1 hover:text-foreground",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
        {active ? (
          sort.dir === "asc" ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )
        ) : (
          <ChevronsUpDown className="h-3.5 w-3.5 opacity-50" />
        )}
      </button>
    </TableHead>
  );
}

function OrdersTab({
  orders,
  departments,
  vendorOptions,
  inventoryOptions,
  categories,
  autoOpen,
}: {
  orders: Order[];
  departments: Dept[];
  vendorOptions: VendorOption[];
  inventoryOptions: InventoryOption[];
  categories: string[];
  autoOpen: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState("all");
  const [deptFilter, setDeptFilter] = React.useState("all");
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({
    key: "poDate",
    dir: "desc",
  });
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const [confirmDelete, setConfirmDelete] = React.useState<Order | null>(null);
  const [editing, setEditing] = React.useState<Order | null>(null);
  const [payingOrder, setPayingOrder] = React.useState<Order | null>(null);
  const [newOpen, setNewOpen] = React.useState(autoOpen);
  // Bumped per-order to remount its status Select back to the saved value when
  // a transition is rejected (e.g. moving an unapproved draft to ordered).
  const [revertSeq, setRevertSeq] = React.useState<Record<string, number>>({});

  React.useEffect(() => {
    setNewOpen(autoOpen);
  }, [autoOpen]);

  function onSort(key: SortKey) {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === "asc" ? "desc" : "asc" }
        : { key, dir: "asc" },
    );
  }

  const visible = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    let rows = orders.filter((o) => {
      if (statusFilter !== "all" && o.status !== statusFilter) return false;
      if (deptFilter !== "all" && (o.departmentId ?? "") !== deptFilter)
        return false;
      if (!needle) return true;
      return (
        (o.poId ?? "").toLowerCase().includes(needle) ||
        (o.vendorName ?? "").toLowerCase().includes(needle) ||
        (o.departmentName ?? "").toLowerCase().includes(needle) ||
        o.items.some((i) => i.itemName.toLowerCase().includes(needle))
      );
    });

    const dir = sort.dir === "asc" ? 1 : -1;
    rows = [...rows].sort((a, b) => {
      const k = sort.key;
      let av: string | number;
      let bv: string | number;
      if (k === "total" || k === "paid") {
        av = a[k];
        bv = b[k];
      } else {
        av = (a[k] ?? "").toString().toLowerCase();
        bv = (b[k] ?? "").toString().toLowerCase();
      }
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
    return rows;
  }, [orders, q, statusFilter, deptFilter, sort]);

  function revertStatus(o: Order) {
    setRevertSeq((prev) => ({ ...prev, [o.id]: (prev[o.id] ?? 0) + 1 }));
  }

  function changeStatus(o: Order, status: string) {
    if (status === o.status) return;
    setPendingId(o.id);
    startTransition(async () => {
      const res = await updateOrderStatusAction(o.id, status);
      setPendingId(null);
      if (res?.ok) {
        toast.success(
          status === "delivered"
            ? "Delivered — inventory updated."
            : `Order set to ${status}.`,
        );
        router.refresh();
      } else {
        // Approval gate (or any domain failure): surface the message and snap
        // the Select back to the order's saved status.
        toast.error(res?.error ?? "Could not update status.");
        revertStatus(o);
      }
    });
  }

  function doDelete(o: Order) {
    setPendingId(o.id);
    startTransition(async () => {
      const res = await deleteOrderAction(o.id);
      setPendingId(null);
      setConfirmDelete(null);
      if (res.ok) {
        toast.success("Order deleted.");
        router.refresh();
      } else {
        toast.error("Could not delete order.");
      }
    });
  }

  const csvColumns = [
    { key: "poId", label: "PO ID", get: (o: Order) => o.poId ?? "" },
    { key: "vendor", label: "Vendor", get: (o: Order) => o.vendorName ?? "" },
    {
      key: "department",
      label: "Department",
      get: (o: Order) => o.departmentName ?? "",
    },
    { key: "items", label: "Items", get: (o: Order) => clubItems(o.items) },
    { key: "total", label: "Total", get: (o: Order) => o.total },
    { key: "paid", label: "Paid", get: (o: Order) => o.paid },
    { key: "remaining", label: "Remaining", get: (o: Order) => o.remaining },
    { key: "status", label: "Status", get: (o: Order) => o.status },
    { key: "poDate", label: "Order date", get: (o: Order) => o.poDate ?? "" },
    {
      key: "expDelivery",
      label: "Expected",
      get: (o: Order) => o.expDelivery ?? "",
    },
    {
      key: "deliveredOn",
      label: "Delivered",
      get: (o: Order) => o.deliveredOn ?? "",
    },
  ];

  const toEditable = (o: Order): EditableOrder => ({
    id: o.id,
    poId: o.poId,
    vendorId: o.vendorId,
    departmentId: o.departmentId,
    poDate: o.poDate,
    expDelivery: o.expDelivery,
    paymentTerms: o.paymentTerms,
    status: o.status,
    notes: o.notes,
    appliedToInventory: o.appliedToInventory,
    items: o.items,
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search PO id, vendor or item…"
            className="pl-9"
          />
        </div>

        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="h-9 w-[150px]">
            <SelectValue placeholder="Status" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All statuses</SelectItem>
            {ORDER_STATUSES.map((s) => (
              <SelectItem key={s.value} value={s.value}>
                {s.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={deptFilter} onValueChange={setDeptFilter}>
          <SelectTrigger className="h-9 w-[170px]">
            <SelectValue placeholder="Department" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All departments</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <ExportCsvButton
          filename="purchase-orders"
          columns={csvColumns}
          rows={visible}
        />

        <ImportCsvDialog
          title="Import orders"
          description="Rows sharing a PO ID become one order with multiple line items (blank PO ID = its own order). Vendors are created if missing."
          templateHeaders={["PO ID", "Vendor", "Department", "Item", "Qty", "Unit", "Unit cost", "Status", "Order date", "Expected delivery", "Payment terms"]}
          sampleRow={{ "PO ID": "PO-00100", Vendor: "MAHIS", Department: "Lab", Item: "Ring Binder A4", Qty: "12", Unit: "pcs", "Unit cost": "72", Status: "ordered", "Order date": "2026-06-06" }}
          action={importOrdersAction}
          label="Import"
        />

        <OrderDialog
          vendors={vendorOptions}
          departments={departments}
          inventoryOptions={inventoryOptions}
          categories={categories}
          open={newOpen}
          onOpenChange={setNewOpen}
          trigger={
            <Button size="sm">
              <ChevronRight className="hidden" />
              New Order
            </Button>
          }
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-8 w-8" />}
          title={
            orders.length === 0 ? "No purchase orders" : "No matching orders"
          }
          description={
            orders.length === 0
              ? "Create an order, then mark it Delivered to push stock into Inventory."
              : "Try a different search or filter."
          }
          action={
            orders.length === 0 ? (
              <Button size="sm" onClick={() => setNewOpen(true)}>
                New Order
              </Button>
            ) : undefined
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHeader
                    label="PO ID"
                    field="poId"
                    sort={sort}
                    onSort={onSort}
                  />
                  <SortHeader
                    label="Vendor"
                    field="vendorName"
                    sort={sort}
                    onSort={onSort}
                  />
                  <SortHeader
                    label="Department"
                    field="departmentName"
                    sort={sort}
                    onSort={onSort}
                  />
                  <TableHead>Items</TableHead>
                  <SortHeader
                    label="Total"
                    field="total"
                    sort={sort}
                    onSort={onSort}
                    className="text-right"
                  />
                  <TableHead>Payment</TableHead>
                  <SortHeader
                    label="Status"
                    field="status"
                    sort={sort}
                    onSort={onSort}
                  />
                  <SortHeader
                    label="Order date"
                    field="poDate"
                    sort={sort}
                    onSort={onSort}
                  />
                  <TableHead>Expected / Delivered</TableHead>
                  <TableHead className="w-20 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((o) => {
                  const rowPending = isPending && pendingId === o.id;
                  const gated = isOrderGated(o);
                  const pct =
                    o.total > 0
                      ? Math.min(100, (o.paid / o.total) * 100)
                      : o.paid > 0
                        ? 100
                        : 0;
                  return (
                    <TableRow
                      key={o.id}
                      className={cn(
                        "align-top",
                        rowPending && "opacity-60",
                        gated && "bg-warning/[0.04]",
                      )}
                    >
                      <TableCell className="py-3 font-mono text-xs">
                        {o.poId ?? "—"}
                      </TableCell>
                      <TableCell className="py-3 font-medium">
                        {o.vendorName ?? "—"}
                      </TableCell>
                      <TableCell className="py-3 text-muted-foreground">
                        {o.departmentName ?? "—"}
                      </TableCell>

                      {/* Items clubbed into a single stacked cell */}
                      <TableCell className="py-3">
                        {o.items.length === 0 ? (
                          <span className="text-xs text-muted-foreground">
                            No items
                          </span>
                        ) : (
                          <div className="flex max-w-[260px] flex-col gap-0.5">
                            {o.items.map((line) => (
                              <div
                                key={line.id}
                                className="flex items-baseline gap-1.5 text-xs"
                              >
                                <span className="truncate font-medium">
                                  {line.itemName}
                                </span>
                                <span className="shrink-0 text-muted-foreground tabular-nums">
                                  ×{line.qty}
                                  {line.unit ? ` ${line.unit}` : ""}
                                </span>
                              </div>
                            ))}
                          </div>
                        )}
                      </TableCell>

                      <TableCell className="py-3 text-right tabular-nums">
                        {formatINR(o.total)}
                      </TableCell>

                      {/* Payment cell */}
                      <TableCell className="py-3">
                        <div className="min-w-[150px] space-y-1.5">
                          <div className="text-xs tabular-nums">
                            <span className="font-medium text-success">
                              {formatINR(o.paid)}
                            </span>
                            <span className="text-muted-foreground">
                              {" "}
                              / {formatINR(o.total)}
                            </span>
                          </div>
                          <div className="h-1 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-primary"
                              style={{ width: `${pct}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[11px] text-muted-foreground">
                              {o.remaining > 0
                                ? `${formatINR(o.remaining)} left`
                                : "Settled"}
                            </span>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="h-6 px-1.5 text-[11px] text-primary hover:text-primary"
                              onClick={() => setPayingOrder(o)}
                            >
                              <Wallet className="mr-1 h-3 w-3" />
                              Payment
                            </Button>
                          </div>
                        </div>
                      </TableCell>

                      <TableCell className="py-3">
                        <div className="space-y-1.5">
                          <div className="flex items-center gap-1">
                            <Select
                              key={`${o.id}-${revertSeq[o.id] ?? 0}`}
                              value={o.status}
                              onValueChange={(v) => changeStatus(o, v)}
                              disabled={rowPending}
                            >
                              <SelectTrigger className="h-8 w-[130px]">
                                <SelectValue>
                                  <PoStatusBadge value={o.status} />
                                </SelectValue>
                              </SelectTrigger>
                              <SelectContent>
                                {ORDER_STATUSES.map((s) => (
                                  <SelectItem key={s.value} value={s.value}>
                                    {s.label}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                            <TooltipProvider>
                              <Tooltip>
                                <TooltipTrigger asChild>
                                  <span className="text-muted-foreground">
                                    <Info className="h-3.5 w-3.5" />
                                  </span>
                                </TooltipTrigger>
                                <TooltipContent className="max-w-56">
                                  {gated
                                    ? "This draft needs approval (in the Approvals tab) before it can be moved to Ordered or Delivered."
                                    : "Delivered updates inventory automatically; moving out of Delivered reverses it."}
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                          {o.status === "draft" && (
                            <div className="flex items-center gap-1">
                              <ApprovalBadge order={o} />
                              {gated && (
                                <span className="text-[11px] text-muted-foreground">
                                  Can’t order yet
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </TableCell>

                      <TableCell className="py-3 text-muted-foreground">
                        {fmtDate(o.poDate)}
                      </TableCell>
                      <TableCell className="py-3 text-muted-foreground">
                        {o.deliveredOn ? (
                          <span className="text-success">
                            Delivered {fmtDate(o.deliveredOn)}
                          </span>
                        ) : (
                          <>Exp. {fmtDate(o.expDelivery)}</>
                        )}
                      </TableCell>

                      <TableCell className="py-3">
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-foreground"
                            disabled={rowPending}
                            onClick={() => setEditing(o)}
                            aria-label="Edit order"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-7 w-7 text-muted-foreground hover:text-destructive"
                            disabled={rowPending}
                            onClick={() => setConfirmDelete(o)}
                            aria-label="Delete order"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

      {/* Edit dialog (controlled, rebuilt per order via key) */}
      {editing && (
        <OrderDialog
          key={editing.id}
          vendors={vendorOptions}
          departments={departments}
          inventoryOptions={inventoryOptions}
          categories={categories}
          order={toEditable(editing)}
          open={true}
          onOpenChange={(o) => {
            if (!o) setEditing(null);
          }}
          trigger={null}
        />
      )}

      {/* Payments dialog */}
      {payingOrder && (
        <OrderPaymentsDialog
          key={payingOrder.id}
          orderId={payingOrder.id}
          orderLabel={
            payingOrder.poId ?? payingOrder.vendorName ?? "Purchase order"
          }
          total={payingOrder.total}
          open={true}
          onOpenChange={(o) => {
            if (!o) setPayingOrder(null);
          }}
        />
      )}

      {/* Delete confirm */}
      <Dialog
        open={confirmDelete != null}
        onOpenChange={(o) => {
          if (!o) setConfirmDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete order?</DialogTitle>
            <DialogDescription>
              {confirmDelete?.appliedToInventory
                ? "This order is delivered — deleting it will also reverse the stock it added to inventory."
                : "This permanently removes the purchase order, its line items and payments."}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              variant="outline"
              onClick={() => setConfirmDelete(null)}
              disabled={isPending}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              onClick={() => confirmDelete && doDelete(confirmDelete)}
              disabled={isPending}
            >
              {isPending ? "Deleting…" : "Delete order"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
