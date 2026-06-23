"use client";

import * as React from "react";
import { format, parseISO } from "date-fns";
import {
  Boxes,
  ClipboardList,
  PackageCheck,
  Receipt,
  ShoppingCart,
  TriangleAlert,
  Wallet,
} from "lucide-react";

import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import {
  PrStatusBadge,
  PoStatusBadge,
  UrgencyBadge,
  ExpiryBadge,
} from "@/components/shared/badges";
import { formatINR } from "@/lib/utils";

// ---------------------------------------------------------------- types
type DeptRef = { id: string; name: string };

type RequestItem = {
  id: string;
  itemText: string;
  qty: number | null;
  unit: string | null;
  urgency: string | null;
  status: string | null;
  requestedByName: string | null;
  departments: DeptRef[];
};

type OrderItem = {
  id: string;
  poId: string | null;
  vendorName: string | null;
  status: string | null;
  approvalStatus: string | null;
  total: number;
  paid: number;
  remaining: number;
  deliveredOn: string | null;
  departments: DeptRef[];
};

type ExpenseItem = {
  id: string;
  description: string;
  amountNum: number;
  expenseDate: string;
  departments: DeptRef[];
};

type InventoryItem = {
  id: string;
  name: string;
  location: string | null;
  unit: string | null;
  onHand: number;
  isLow: boolean;
  expiryDate: string | null;
  departmentName: string | null;
};

export type ProjectDashboard = {
  departmentIds: string[];
  requests: {
    total: number;
    pending: number;
    approved: number;
    ordered: number;
    rejected: number;
    items: RequestItem[];
  };
  orders: {
    total: number;
    draft: number;
    pendingApproval: number;
    ordered: number;
    delivered: number;
    cancelled: number;
    value: number;
    paid: number;
    outstanding: number;
    items: OrderItem[];
  };
  expenses: {
    total: number;
    count: number;
    items: ExpenseItem[];
  };
  inventory: {
    total: number;
    low: number;
    expiring: number;
    items: InventoryItem[];
  };
  spend: number;
};

// ---------------------------------------------------------------- helpers
function fmtDate(d: string | null | undefined): string {
  if (!d) return "—";
  try {
    return format(parseISO(d), "d MMM yyyy");
  } catch {
    return d;
  }
}

function DeptChips({ depts }: { depts: DeptRef[] }) {
  if (!depts.length)
    return <span className="text-xs text-muted-foreground">—</span>;
  return (
    <div className="flex flex-wrap gap-1">
      {depts.map((d) => (
        <Badge key={d.id} variant="muted" className="text-[10px]">
          {d.name}
        </Badge>
      ))}
    </div>
  );
}

/** A small inline count chip used in section sub-headers. */
function CountChip({
  label,
  value,
  tone = "muted",
}: {
  label: string;
  value: number;
  tone?: "muted" | "info" | "success" | "warning" | "destructive";
}) {
  return (
    <Badge variant={tone} className="gap-1 font-normal">
      <span className="tabular-nums font-semibold">{value}</span>
      <span className="opacity-80">{label}</span>
    </Badge>
  );
}

function SectionShell({
  icon,
  title,
  description,
  chips,
  action,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  description: string;
  chips?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className="space-y-1.5">
            <CardTitle className="flex items-center gap-2 text-base">
              <span className="text-muted-foreground">{icon}</span>
              {title}
            </CardTitle>
            <CardDescription>{description}</CardDescription>
            {chips && <div className="flex flex-wrap gap-1.5 pt-1">{chips}</div>}
          </div>
          {action}
        </div>
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

// ---------------------------------------------------------------- main
export function ProjectsView({
  data,
  selectedNames,
}: {
  data: ProjectDashboard;
  selectedNames: string[];
}) {
  const { requests, orders, expenses, inventory } = data;

  const scopeLabel =
    selectedNames.length === 0
      ? "All departments"
      : selectedNames.join(" · ");

  const ordersInFlight = orders.draft + orders.ordered;

  return (
    <div className="space-y-6">
      {/* Scope line */}
      <div className="flex items-center gap-2 text-sm text-muted-foreground">
        <span className="font-medium text-foreground">Viewing:</span>
        <span>{scopeLabel}</span>
      </div>

      {/* ---------------------------------------------------------------- summary stats */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Open requests"
          value={requests.pending}
          hint={`of ${requests.total} total`}
          icon={<ClipboardList className="h-4 w-4" />}
          tone="info"
        />
        <StatCard
          label="In flight orders"
          value={ordersInFlight}
          hint="draft + ordered, not delivered"
          icon={<ShoppingCart className="h-4 w-4" />}
        />
        <StatCard
          label="Delivered"
          value={orders.delivered}
          hint={`of ${orders.total} orders`}
          icon={<PackageCheck className="h-4 w-4" />}
          tone="success"
        />
        <StatCard
          label="Order value"
          value={formatINR(orders.value)}
          hint="excludes cancelled"
          icon={<Receipt className="h-4 w-4" />}
        />
        <StatCard
          label="Outstanding"
          value={formatINR(orders.outstanding)}
          hint="still to be paid"
          icon={<TriangleAlert className="h-4 w-4" />}
          tone="warning"
        />
        <StatCard
          label="Spend"
          value={formatINR(data.spend)}
          hint="paid + expenses"
          icon={<Wallet className="h-4 w-4" />}
        />
      </div>

      {/* ---------------------------------------------------------------- requests */}
      <SectionShell
        icon={<ClipboardList className="h-4 w-4" />}
        title="Requests"
        description="Purchase requests raised for this selection"
        chips={
          <>
            <CountChip label="pending" value={requests.pending} tone="info" />
            <CountChip
              label="approved"
              value={requests.approved}
              tone="success"
            />
            <CountChip label="ordered" value={requests.ordered} tone="muted" />
            {requests.rejected > 0 && (
              <CountChip
                label="rejected"
                value={requests.rejected}
                tone="destructive"
              />
            )}
          </>
        }
        action={
          <ExportCsvButton
            filename="projects-requests"
            columns={[
              { key: "itemText", label: "Item" },
              {
                key: "status",
                label: "Status",
                get: (r: RequestItem) => r.status ?? "",
              },
              {
                key: "urgency",
                label: "Urgency",
                get: (r: RequestItem) => r.urgency ?? "",
              },
              {
                key: "qty",
                label: "Qty",
                get: (r: RequestItem) =>
                  r.qty != null ? `${r.qty} ${r.unit ?? ""}`.trim() : "",
              },
              {
                key: "requestedByName",
                label: "Requested by",
                get: (r: RequestItem) => r.requestedByName ?? "",
              },
              {
                key: "departments",
                label: "Departments",
                get: (r: RequestItem) =>
                  r.departments.map((d) => d.name).join("; "),
              },
            ]}
            rows={requests.items}
          />
        }
      >
        {requests.items.length === 0 ? (
          <EmptyState
            icon={<ClipboardList className="h-6 w-6" />}
            title="No requests"
            description="No purchase requests match the selected departments."
          />
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Urgency</TableHead>
                  <TableHead>Qty</TableHead>
                  <TableHead>Requested by</TableHead>
                  <TableHead>Departments</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {requests.items.map((r) => (
                  <TableRow key={r.id}>
                    <TableCell className="max-w-[260px] font-medium">
                      <span className="block truncate">{r.itemText}</span>
                    </TableCell>
                    <TableCell>
                      <PrStatusBadge value={r.status} />
                    </TableCell>
                    <TableCell>
                      <UrgencyBadge value={r.urgency} />
                    </TableCell>
                    <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                      {r.qty != null
                        ? `${r.qty} ${r.unit ?? ""}`.trim()
                        : "—"}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {r.requestedByName ?? "—"}
                    </TableCell>
                    <TableCell>
                      <DeptChips depts={r.departments} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionShell>

      {/* ---------------------------------------------------------------- orders */}
      <SectionShell
        icon={<ShoppingCart className="h-4 w-4" />}
        title="Orders"
        description="Purchase orders, payment progress and delivery"
        chips={
          <>
            <CountChip label="draft" value={orders.draft} tone="muted" />
            <CountChip
              label="awaiting approval"
              value={orders.pendingApproval}
              tone="warning"
            />
            <CountChip label="ordered" value={orders.ordered} tone="info" />
            <CountChip
              label="delivered"
              value={orders.delivered}
              tone="success"
            />
            {orders.cancelled > 0 && (
              <CountChip
                label="cancelled"
                value={orders.cancelled}
                tone="destructive"
              />
            )}
          </>
        }
        action={
          <ExportCsvButton
            filename="projects-orders"
            columns={[
              {
                key: "poId",
                label: "PO ID",
                get: (o: OrderItem) => o.poId ?? "",
              },
              {
                key: "vendorName",
                label: "Vendor",
                get: (o: OrderItem) => o.vendorName ?? "",
              },
              {
                key: "status",
                label: "Status",
                get: (o: OrderItem) => o.status ?? "",
              },
              { key: "total", label: "Total", get: (o: OrderItem) => o.total },
              { key: "paid", label: "Paid", get: (o: OrderItem) => o.paid },
              {
                key: "remaining",
                label: "Remaining",
                get: (o: OrderItem) => o.remaining,
              },
              {
                key: "deliveredOn",
                label: "Delivered",
                get: (o: OrderItem) => o.deliveredOn ?? "",
              },
              {
                key: "departments",
                label: "Departments",
                get: (o: OrderItem) =>
                  o.departments.map((d) => d.name).join("; "),
              },
            ]}
            rows={orders.items}
          />
        }
      >
        {orders.items.length === 0 ? (
          <EmptyState
            icon={<ShoppingCart className="h-6 w-6" />}
            title="No orders"
            description="No purchase orders match the selected departments."
          />
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>PO ID</TableHead>
                  <TableHead>Vendor</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="text-right">Total</TableHead>
                  <TableHead className="text-right">Paid</TableHead>
                  <TableHead className="text-right">Remaining</TableHead>
                  <TableHead>Delivered</TableHead>
                  <TableHead>Departments</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {orders.items.map((o) => (
                  <TableRow key={o.id}>
                    <TableCell className="whitespace-nowrap font-mono text-xs text-muted-foreground">
                      {o.poId ?? "—"}
                    </TableCell>
                    <TableCell className="max-w-[200px] font-medium">
                      <span className="block truncate">
                        {o.vendorName ?? "—"}
                      </span>
                    </TableCell>
                    <TableCell>
                      <PoStatusBadge value={o.status} />
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatINR(o.total)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums text-muted-foreground">
                      {formatINR(o.paid)}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {o.remaining > 0 ? (
                        <span className="font-medium text-warning">
                          {formatINR(o.remaining)}
                        </span>
                      ) : (
                        <span className="text-muted-foreground">—</span>
                      )}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {fmtDate(o.deliveredOn)}
                    </TableCell>
                    <TableCell>
                      <DeptChips depts={o.departments} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionShell>

      {/* ---------------------------------------------------------------- expenses */}
      <SectionShell
        icon={<Receipt className="h-4 w-4" />}
        title="Expenses"
        description="Direct expenses tagged to this selection"
        chips={
          <>
            <CountChip label="entries" value={expenses.count} tone="muted" />
            <Badge variant="secondary" className="gap-1 font-normal">
              <span className="tabular-nums font-semibold">
                {formatINR(expenses.total)}
              </span>
              <span className="opacity-80">total</span>
            </Badge>
          </>
        }
        action={
          <ExportCsvButton
            filename="projects-expenses"
            columns={[
              { key: "description", label: "Description" },
              {
                key: "amountNum",
                label: "Amount",
                get: (e: ExpenseItem) => e.amountNum,
              },
              {
                key: "expenseDate",
                label: "Date",
                get: (e: ExpenseItem) => e.expenseDate,
              },
              {
                key: "departments",
                label: "Departments",
                get: (e: ExpenseItem) =>
                  e.departments.map((d) => d.name).join("; "),
              },
            ]}
            rows={expenses.items}
          />
        }
      >
        {expenses.items.length === 0 ? (
          <EmptyState
            icon={<Receipt className="h-6 w-6" />}
            title="No expenses"
            description="No expenses are tagged to the selected departments."
          />
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Description</TableHead>
                  <TableHead className="text-right">Amount</TableHead>
                  <TableHead>Date</TableHead>
                  <TableHead>Departments</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {expenses.items.map((e) => (
                  <TableRow key={e.id}>
                    <TableCell className="max-w-[320px] font-medium">
                      <span className="block truncate">{e.description}</span>
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      {formatINR(e.amountNum)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {fmtDate(e.expenseDate)}
                    </TableCell>
                    <TableCell>
                      <DeptChips depts={e.departments} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionShell>

      {/* ---------------------------------------------------------------- inventory */}
      <SectionShell
        icon={<Boxes className="h-4 w-4" />}
        title="Inventory"
        description="Stock owned by the selected departments"
        chips={
          <>
            <CountChip label="items" value={inventory.total} tone="muted" />
            {inventory.low > 0 && (
              <CountChip label="low" value={inventory.low} tone="destructive" />
            )}
            {inventory.expiring > 0 && (
              <CountChip
                label="expiring"
                value={inventory.expiring}
                tone="warning"
              />
            )}
          </>
        }
        action={
          <ExportCsvButton
            filename="projects-inventory"
            columns={[
              { key: "name", label: "Item" },
              {
                key: "location",
                label: "Location",
                get: (i: InventoryItem) => i.location ?? "",
              },
              {
                key: "onHand",
                label: "On hand",
                get: (i: InventoryItem) =>
                  `${i.onHand} ${i.unit ?? ""}`.trim(),
              },
              {
                key: "isLow",
                label: "Low",
                get: (i: InventoryItem) => (i.isLow ? "yes" : "no"),
              },
              {
                key: "expiryDate",
                label: "Expiry",
                get: (i: InventoryItem) => i.expiryDate ?? "",
              },
            ]}
            rows={inventory.items}
          />
        }
      >
        {inventory.items.length === 0 ? (
          <EmptyState
            icon={<Boxes className="h-6 w-6" />}
            title="No inventory"
            description="No inventory items belong to the selected departments."
          />
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Item</TableHead>
                  <TableHead>Location</TableHead>
                  <TableHead className="text-right">On hand</TableHead>
                  <TableHead>Expiry</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {inventory.items.map((i) => (
                  <TableRow key={i.id}>
                    <TableCell className="max-w-[260px] font-medium">
                      <span className="block truncate">{i.name}</span>
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {i.location ?? "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums">
                      <span className="inline-flex items-center justify-end gap-2">
                        <span>
                          {i.onHand}
                          {i.unit ? (
                            <span className="ml-1 text-xs text-muted-foreground">
                              {i.unit}
                            </span>
                          ) : null}
                        </span>
                        {i.isLow && (
                          <Badge
                            variant="destructive"
                            className="text-[10px]"
                          >
                            Low
                          </Badge>
                        )}
                      </span>
                    </TableCell>
                    <TableCell>
                      <ExpiryBadge date={i.expiryDate} />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>
        )}
      </SectionShell>
    </div>
  );
}
