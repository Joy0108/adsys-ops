"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  ChevronRight,
  ChevronDown,
  Search,
  Boxes,
  ClipboardList,
  Building2,
  Inbox,
  Trash2,
  PackagePlus,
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
import {
  PrStatusBadge,
  PoStatusBadge,
  UrgencyBadge,
} from "@/components/shared/badges";
import { PR_STATUS } from "@/lib/domain/labels";
import { cn, formatINR } from "@/lib/utils";
import { RequestCreateDialog } from "./request-create-dialog";
import { NewOrderDialog } from "./new-order-dialog";
import { VendorDialog } from "./vendor-dialog";
import { AttachmentsControl } from "./attachments-control";
import {
  advanceRequestAction,
  updateOrderStatusAction,
  deleteOrderAction,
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
  poDate: string | null;
  expDelivery: string | null;
  deliveredOn: string | null;
  status: string;
  paymentTerms: string | null;
  pocText: string | null;
  notes: string | null;
  appliedToInventory: boolean;
  createdAt: Date | string;
  items: OrderItem[];
  itemCount: number;
  total: number;
};

type Vendor = {
  id: string;
  name: string;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  city: string | null;
  defaultPaymentTerms: string | null;
  leadTimeDays: number | null;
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

// ---------------------------------------------------------------- main
export function ProcurementTabs({
  requests,
  orders,
  vendors,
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
  vendors: Vendor[];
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
        <TabsTrigger value="vendors">
          <Building2 className="mr-1.5 h-4 w-4" />
          Vendors
          <Badge variant="muted" className="ml-2">
            {vendors.length}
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
          vendorOptions={vendorOptions}
          inventoryOptions={inventoryOptions}
          categories={categories}
          autoOpen={autoOpenOrder}
        />
      </TabsContent>
      <TabsContent value="vendors">
        <VendorsTab vendors={vendors} />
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
function OrdersTab({
  orders,
  vendorOptions,
  inventoryOptions,
  categories,
  autoOpen,
}: {
  orders: Order[];
  vendorOptions: VendorOption[];
  inventoryOptions: InventoryOption[];
  categories: string[];
  autoOpen: boolean;
}) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [expanded, setExpanded] = React.useState<Set<string>>(new Set());
  const [pendingId, setPendingId] = React.useState<string | null>(null);
  const [isPending, startTransition] = React.useTransition();
  const [confirmDelete, setConfirmDelete] = React.useState<Order | null>(null);

  const visible = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return orders;
    return orders.filter(
      (o) =>
        (o.poId ?? "").toLowerCase().includes(needle) ||
        (o.vendorName ?? "").toLowerCase().includes(needle),
    );
  }, [orders, q]);

  function toggle(id: string) {
    setExpanded((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function changeStatus(o: Order, status: string) {
    if (status === o.status) return;
    setPendingId(o.id);
    startTransition(async () => {
      const res = await updateOrderStatusAction(o.id, status);
      setPendingId(null);
      if (res.ok) {
        toast.success(
          status === "delivered"
            ? "Delivered — inventory updated."
            : `Order set to ${status}.`,
        );
        router.refresh();
      } else {
        toast.error("Could not update status.");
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

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search PO id or vendor…"
            className="pl-9"
          />
        </div>
        <NewOrderDialog
          vendors={vendorOptions}
          inventoryOptions={inventoryOptions}
          categories={categories}
          defaultOpen={autoOpen}
        />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-8 w-8" />}
          title="No purchase orders"
          description="Create an order, then mark it Delivered to push stock into Inventory."
          action={
            <NewOrderDialog
              vendors={vendorOptions}
              inventoryOptions={inventoryOptions}
              categories={categories}
            />
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead className="w-8" />
                  <TableHead>PO ID</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Items</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Order date</TableHead>
                  <TableHead>Expected / Delivered</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((o) => {
                  const isOpen = expanded.has(o.id);
                  const rowPending = isPending && pendingId === o.id;
                  return (
                    <React.Fragment key={o.id}>
                      <TableRow
                        className={cn(rowPending && "opacity-60")}
                      >
                        <TableCell className="py-2">
                          {o.items.length > 0 && (
                            <Button
                              size="icon"
                              variant="ghost"
                              className="h-7 w-7 text-muted-foreground"
                              onClick={() => toggle(o.id)}
                              aria-label={isOpen ? "Collapse" : "Expand"}
                            >
                              {isOpen ? (
                                <ChevronDown className="h-4 w-4" />
                              ) : (
                                <ChevronRight className="h-4 w-4" />
                              )}
                            </Button>
                          )}
                        </TableCell>
                        <TableCell className="font-mono text-xs">
                          {o.poId ?? "—"}
                        </TableCell>
                        <TableCell className="font-medium">
                          {o.vendorName ?? "—"}
                        </TableCell>
                        <TableCell>
                          <button
                            type="button"
                            onClick={() => o.items.length > 0 && toggle(o.id)}
                            className="text-sm text-muted-foreground hover:text-foreground"
                          >
                            {o.itemCount}{" "}
                            {o.itemCount === 1 ? "item" : "items"}
                          </button>
                        </TableCell>
                        <TableCell className="text-right tabular-nums">
                          {formatINR(o.total)}
                        </TableCell>
                        <TableCell>
                          <div className="flex items-center gap-1">
                            <Select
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
                                  Setting status to Delivered updates inventory
                                  automatically; moving out of Delivered
                                  reverses it.
                                </TooltipContent>
                              </Tooltip>
                            </TooltipProvider>
                          </div>
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {fmtDate(o.poDate)}
                        </TableCell>
                        <TableCell className="text-muted-foreground">
                          {o.deliveredOn ? (
                            <span className="text-success">
                              Delivered {fmtDate(o.deliveredOn)}
                            </span>
                          ) : (
                            <>Exp. {fmtDate(o.expDelivery)}</>
                          )}
                        </TableCell>
                        <TableCell>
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
                        </TableCell>
                      </TableRow>

                      {isOpen && o.items.length > 0 && (
                        <TableRow className="bg-muted/30 hover:bg-muted/30">
                          <TableCell />
                          <TableCell colSpan={8} className="py-3">
                            <div className="space-y-1.5">
                              {o.items.map((line) => {
                                const isNewItem =
                                  line.createdInventory ||
                                  !!line.newCategory ||
                                  !line.inventoryItemId;
                                return (
                                  <div
                                    key={line.id}
                                    className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm"
                                  >
                                    <span className="font-medium">
                                      {line.itemName}
                                    </span>
                                    <span className="text-muted-foreground">
                                      ×{line.qty}
                                      {line.unit ? ` ${line.unit}` : ""}
                                    </span>
                                    {line.unitCost != null && (
                                      <span className="text-muted-foreground tabular-nums">
                                        @ {formatINR(Number(line.unitCost))}
                                      </span>
                                    )}
                                    {isNewItem && (
                                      <Badge
                                        variant="info"
                                        className="gap-1"
                                      >
                                        <PackagePlus className="h-3 w-3" />
                                        new → inventory
                                      </Badge>
                                    )}
                                  </div>
                                );
                              })}
                              {o.notes && (
                                <p className="pt-1 text-xs text-muted-foreground">
                                  {o.notes}
                                </p>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                      )}
                    </React.Fragment>
                  );
                })}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}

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
                : "This permanently removes the purchase order and its line items."}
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

// ---------------------------------------------------------------- Vendors
function VendorsTab({ vendors }: { vendors: Vendor[] }) {
  const [q, setQ] = React.useState("");

  const visible = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return vendors;
    return vendors.filter(
      (v) =>
        v.name.toLowerCase().includes(needle) ||
        (v.contactPerson ?? "").toLowerCase().includes(needle) ||
        (v.city ?? "").toLowerCase().includes(needle),
    );
  }, [vendors, q]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative max-w-sm flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search vendor, contact or city…"
            className="pl-9"
          />
        </div>
        <VendorDialog />
      </div>

      {visible.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-8 w-8" />}
          title="No vendors found"
          description={
            vendors.length === 0
              ? "Add your first supplier to pick it on orders."
              : "Try a different search."
          }
          action={vendors.length === 0 ? <VendorDialog /> : undefined}
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Contact</TableHead>
                  <TableHead>City</TableHead>
                  <TableHead>Payment terms</TableHead>
                  <TableHead className="text-right">Lead time</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((v) => (
                  <TableRow key={v.id}>
                    <TableCell className="font-medium">{v.name}</TableCell>
                    <TableCell className="text-muted-foreground">
                      {v.contactPerson ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {v.city ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {v.defaultPaymentTerms ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {v.leadTimeDays != null ? `${v.leadTimeDays}d` : "—"}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        </Card>
      )}
    </div>
  );
}
