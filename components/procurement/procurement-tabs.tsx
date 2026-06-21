"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format, formatDistanceToNow } from "date-fns";
import {
  ChevronRight,
  Search,
  Boxes,
  ClipboardList,
  Building2,
  Package,
  Inbox,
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
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { EmptyState } from "@/components/shared/empty-state";
import { PrStatusBadge, PoStatusBadge, UrgencyBadge } from "@/components/shared/badges";
import { PR_STATUS } from "@/lib/domain/labels";
import { cn, formatINR } from "@/lib/utils";
import { RequestCreateDialog } from "./request-create-dialog";
import { advanceRequestAction } from "@/app/(app)/procurement/actions";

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

type PO = {
  id: string;
  zohoPoId: string | null;
  poDate: string | null;
  unitCost: string | null;
  totalValue: string | null;
  paymentTerms: string | null;
  pocText: string | null;
  leadTimeDays: number | null;
  expDelivery: string | null;
  deliveredOn: string | null;
  status: string;
  vendorName: string | null;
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

type Item = {
  id: string;
  sku: string | null;
  name: string;
  category: string | null;
  unit: string | null;
  stdPrice: string | null;
  preferredVendorId: string | null;
};

type Dept = { id: string; name: string };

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
  items,
  departments,
  defaultTab = "requests",
}: {
  requests: PR[];
  orders: PO[];
  vendors: Vendor[];
  items: Item[];
  departments: Dept[];
  defaultTab?: string;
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
    router.replace(`/procurement?${params.toString()}`, { scroll: false });
  }

  return (
    <Tabs value={tab} onValueChange={onTabChange} className="space-y-4">
      <TabsList>
        <TabsTrigger value="requests">
          <ClipboardList className="mr-1.5 h-4 w-4" />
          Requests
          <Badge variant="muted" className="ml-2">{requests.length}</Badge>
        </TabsTrigger>
        <TabsTrigger value="orders">
          <Boxes className="mr-1.5 h-4 w-4" />
          Orders
          <Badge variant="muted" className="ml-2">{orders.length}</Badge>
        </TabsTrigger>
        <TabsTrigger value="vendors">
          <Building2 className="mr-1.5 h-4 w-4" />
          Vendors
          <Badge variant="muted" className="ml-2">{vendors.length}</Badge>
        </TabsTrigger>
        <TabsTrigger value="items">
          <Package className="mr-1.5 h-4 w-4" />
          Items
          <Badge variant="muted" className="ml-2">{items.length}</Badge>
        </TabsTrigger>
      </TabsList>

      <TabsContent value="requests">
        <RequestsTab requests={requests} departments={departments} />
      </TabsContent>
      <TabsContent value="orders">
        <OrdersTab orders={orders} />
      </TabsContent>
      <TabsContent value="vendors">
        <VendorsTab vendors={vendors} />
      </TabsContent>
      <TabsContent value="items">
        <ItemsTab items={items} />
      </TabsContent>
    </Tabs>
  );
}

// ---------------------------------------------------------------- Requests
function RequestsTab({
  requests,
  departments,
}: {
  requests: PR[];
  departments: Dept[];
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
    () => (filter === "all" ? requests : requests.filter((r) => r.status === filter)),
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
                <span className="ml-1.5 text-xs text-muted-foreground">{count}</span>
              </Button>
            );
          })}
        </div>
        <RequestCreateDialog departments={departments} />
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

                <div className="flex shrink-0 items-center gap-2 self-start sm:self-center">
                  {canAct ? (
                    <DropdownMenu>
                      <DropdownMenuTrigger asChild>
                        <Button size="sm" variant="outline" disabled={rowPending}>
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
                    <span className="text-xs text-muted-foreground">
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
function OrdersTab({ orders }: { orders: PO[] }) {
  const [q, setQ] = React.useState("");

  const visible = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return orders;
    return orders.filter(
      (o) =>
        (o.zohoPoId ?? "").toLowerCase().includes(needle) ||
        (o.vendorName ?? "").toLowerCase().includes(needle),
    );
  }, [orders, q]);

  return (
    <div className="space-y-4">
      <SearchBar
        value={q}
        onChange={setQ}
        placeholder="Search PO id or vendor…"
        count={visible.length}
        noun="orders"
      />
      {visible.length === 0 ? (
        <EmptyState
          icon={<Boxes className="h-8 w-8" />}
          title="No purchase orders"
          description="Approved requests become POs here once raised in Zoho."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead className="text-right">Unit cost</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Exp. delivery</TableHead>
                  <TableHead>Delivered</TableHead>
                  <TableHead>Terms</TableHead>
                  <TableHead>POC</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="font-mono text-xs">
                      {o.zohoPoId ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium">
                      {o.vendorName ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">n/a</TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatINR(Number(o.unitCost))}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatINR(Number(o.totalValue))}
                    </TableCell>
                    <TableCell>
                      <PoStatusBadge value={o.status} />
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(o.expDelivery)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {fmtDate(o.deliveredOn)}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {o.paymentTerms ?? "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {o.pocText ?? "—"}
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
      <SearchBar
        value={q}
        onChange={setQ}
        placeholder="Search vendor, contact or city…"
        count={visible.length}
        noun="vendors"
      />
      {visible.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-8 w-8" />}
          title="No vendors found"
          description="Try a different search."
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

// ---------------------------------------------------------------- Items
function ItemsTab({ items }: { items: Item[] }) {
  const [q, setQ] = React.useState("");

  const visible = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (!needle) return items;
    return items.filter(
      (it) =>
        it.name.toLowerCase().includes(needle) ||
        (it.sku ?? "").toLowerCase().includes(needle) ||
        (it.category ?? "").toLowerCase().includes(needle),
    );
  }, [items, q]);

  return (
    <div className="space-y-4">
      <SearchBar
        value={q}
        onChange={setQ}
        placeholder="Search SKU, name or category…"
        count={visible.length}
        noun="items"
      />
      {visible.length === 0 ? (
        <EmptyState
          icon={<Package className="h-8 w-8" />}
          title="No items found"
          description="Try a different search."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>SKU</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead>Category</TableHead>
                  <TableHead>Unit</TableHead>
                  <TableHead className="text-right">Std price</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((it) => (
                  <TableRow key={it.id}>
                    <TableCell className="font-mono text-xs text-muted-foreground">
                      {it.sku ?? "—"}
                    </TableCell>
                    <TableCell className="font-medium">{it.name}</TableCell>
                    <TableCell>
                      {it.category ? (
                        <Badge variant="muted">{it.category}</Badge>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {it.unit ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {it.stdPrice != null
                        ? formatINR(Number(it.stdPrice))
                        : "—"}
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

// ---------------------------------------------------------------- shared
function SearchBar({
  value,
  onChange,
  placeholder,
  count,
  noun,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  count: number;
  noun: string;
}) {
  return (
    <div className="flex items-center gap-3">
      <div className="relative max-w-sm flex-1">
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="pl-9"
        />
      </div>
      <span className="text-xs text-muted-foreground">
        {count} {noun}
      </span>
    </div>
  );
}
