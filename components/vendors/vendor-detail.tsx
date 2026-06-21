"use client";

import * as React from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from "recharts";
import {
  Star,
  Phone,
  Mail,
  MapPin,
  User,
  CreditCard,
  Timer,
  Award,
  CalendarCheck,
  Package,
} from "lucide-react";
import { format } from "date-fns";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Separator } from "@/components/ui/separator";
import { PoStatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR } from "@/lib/utils";
import { VendorDialog, type VendorFormValues } from "./vendor-dialog";
import { VendorAttachments } from "./vendor-attachments";

const STATUS_BADGE: Record<string, { label: string; variant: any }> = {
  active: { label: "Active", variant: "success" },
  onboarding: { label: "Onboarding", variant: "info" },
  inactive: { label: "Inactive", variant: "muted" },
};

type Order = {
  id: string;
  poId: string | null;
  poDate: string | null;
  deliveredOn: string | null;
  status: string | null;
  total: number;
  paid: number;
  remaining: number;
  items: { itemName: string; qty: number | null }[];
  leadGapDays: number | null;
};

type Detail = {
  vendor: {
    id: string;
    name: string;
    status: string | null;
    rating: number | null;
    contactPerson: string | null;
    phone: string | null;
    email: string | null;
    city: string | null;
    defaultPaymentTerms: string | null;
    leadTimeDays: number | null;
    onboardedOn: string | null;
    certifications: string | null;
    notes: string | null;
  };
  orders: Order[];
  paid: number;
  outstanding: number;
  orderedValue: number;
  leadTimeSeries: { poDate: string | null; gapDays: number; poId: string | null }[];
  avgLeadTime: number | null;
};

const CHART_COLOR = "#6366f1";

function fmtDate(d: string | null) {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return d;
  return format(parsed, "dd MMM yyyy");
}

function Stars({ rating }: { rating: number | null }) {
  if (rating == null) return null;
  return (
    <span className="inline-flex items-center gap-0.5" title={`${rating} / 5`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star
          key={n}
          className={
            n <= rating
              ? "h-3.5 w-3.5 fill-amber-400 text-amber-400"
              : "h-3.5 w-3.5 text-muted-foreground/40"
          }
        />
      ))}
    </span>
  );
}

function MiniStat({
  label,
  value,
  highlight,
}: {
  label: string;
  value: React.ReactNode;
  highlight?: boolean;
}) {
  return (
    <div className="rounded-lg border bg-card/40 px-3 py-2.5">
      <div className="text-[11px] font-medium text-muted-foreground">{label}</div>
      <div
        className={
          "mt-1 text-lg font-semibold tracking-tight " +
          (highlight ? "text-warning" : "")
        }
      >
        {value}
      </div>
    </div>
  );
}

function OrdersTable({ orders }: { orders: Order[] }) {
  if (orders.length === 0) {
    return (
      <p className="px-3 py-6 text-center text-xs text-muted-foreground">
        No orders in this group.
      </p>
    );
  }
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>PO</TableHead>
          <TableHead>Items</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead className="text-right">Paid</TableHead>
          <TableHead className="text-right">Remaining</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Ordered</TableHead>
          <TableHead>Delivered</TableHead>
          <TableHead className="text-right">Lead</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.map((o) => {
          const itemsLabel = o.items.length
            ? o.items
                .map((i) => `${i.itemName}${i.qty ? ` ×${i.qty}` : ""}`)
                .join(", ")
            : "—";
          return (
            <TableRow key={o.id}>
              <TableCell className="font-medium">{o.poId ?? "—"}</TableCell>
              <TableCell className="max-w-[260px]">
                <span className="line-clamp-1" title={itemsLabel}>
                  {itemsLabel}
                </span>
              </TableCell>
              <TableCell className="text-right tabular-nums">
                {formatINR(o.total)}
              </TableCell>
              <TableCell className="text-right tabular-nums text-muted-foreground">
                {formatINR(o.paid)}
              </TableCell>
              <TableCell
                className={
                  "text-right tabular-nums " +
                  (o.remaining > 0 ? "font-medium text-warning" : "text-muted-foreground")
                }
              >
                {formatINR(o.remaining)}
              </TableCell>
              <TableCell>
                <PoStatusBadge value={o.status} />
              </TableCell>
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                {fmtDate(o.poDate)}
              </TableCell>
              <TableCell className="whitespace-nowrap text-xs text-muted-foreground">
                {fmtDate(o.deliveredOn)}
              </TableCell>
              <TableCell className="text-right tabular-nums text-xs">
                {o.leadGapDays != null ? `${o.leadGapDays}d` : "—"}
              </TableCell>
            </TableRow>
          );
        })}
      </TableBody>
    </Table>
  );
}

export function VendorDetail({ detail }: { detail: Detail }) {
  const { vendor, orders, paid, outstanding, orderedValue, leadTimeSeries, avgLeadTime } =
    detail;

  const delivered = orders.filter((o) => o.status === "delivered");
  const pending = orders.filter((o) => o.status === "ordered");

  const statusMeta = STATUS_BADGE[vendor.status ?? ""] ?? {
    label: vendor.status ?? "—",
    variant: "muted",
  };

  const editValues: VendorFormValues = {
    id: vendor.id,
    name: vendor.name,
    status: vendor.status,
    rating: vendor.rating,
    contactPerson: vendor.contactPerson,
    phone: vendor.phone,
    email: vendor.email,
    city: vendor.city,
    defaultPaymentTerms: vendor.defaultPaymentTerms,
    leadTimeDays: vendor.leadTimeDays,
    onboardedOn: vendor.onboardedOn,
    certifications: vendor.certifications,
    notes: vendor.notes,
  };

  return (
    <div className="space-y-4">
      {/* Header */}
      <Card>
        <CardContent className="p-5">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-semibold tracking-tight">
                  {vendor.name}
                </h2>
                <Badge variant={statusMeta.variant}>{statusMeta.label}</Badge>
                <Stars rating={vendor.rating} />
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1.5 text-sm text-muted-foreground">
                {vendor.contactPerson && (
                  <span className="inline-flex items-center gap-1.5">
                    <User className="h-3.5 w-3.5" />
                    {vendor.contactPerson}
                  </span>
                )}
                {vendor.phone && (
                  <span className="inline-flex items-center gap-1.5">
                    <Phone className="h-3.5 w-3.5" />
                    {vendor.phone}
                  </span>
                )}
                {vendor.email && (
                  <a
                    href={`mailto:${vendor.email}`}
                    className="inline-flex items-center gap-1.5 hover:text-foreground hover:underline"
                  >
                    <Mail className="h-3.5 w-3.5" />
                    {vendor.email}
                  </a>
                )}
                {vendor.city && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5" />
                    {vendor.city}
                  </span>
                )}
                {vendor.defaultPaymentTerms && (
                  <span className="inline-flex items-center gap-1.5">
                    <CreditCard className="h-3.5 w-3.5" />
                    {vendor.defaultPaymentTerms}
                  </span>
                )}
              </div>
            </div>
            <VendorDialog mode="edit" vendor={editValues} />
          </div>

          {/* Stat row */}
          <div className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
            <MiniStat label="Orders" value={orders.length} />
            <MiniStat label="Delivered" value={delivered.length} />
            <MiniStat label="Pending" value={pending.length} />
            <MiniStat label="Ordered value" value={formatINR(orderedValue)} />
            <MiniStat label="Paid" value={formatINR(paid)} />
            <MiniStat
              label="Outstanding"
              value={formatINR(outstanding)}
              highlight={outstanding > 0}
            />
          </div>
        </CardContent>
      </Card>

      {/* Lead-time analysis */}
      <Card>
        <CardHeader className="p-5 pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Timer className="h-4 w-4 text-muted-foreground" />
            Lead-time analysis
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 pt-2">
          {avgLeadTime != null ? (
            <p className="text-sm text-muted-foreground">
              Averages{" "}
              <span className="font-semibold text-foreground">
                {avgLeadTime} days
              </span>{" "}
              from order to delivery across {leadTimeSeries.length} delivered
              order{leadTimeSeries.length === 1 ? "" : "s"}.
            </p>
          ) : (
            <p className="text-sm text-muted-foreground">
              No delivered orders yet — lead time will appear once deliveries are
              recorded.
            </p>
          )}

          {leadTimeSeries.length > 0 && (
            <div className="mt-4 h-52 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart
                  data={leadTimeSeries.map((s) => ({
                    label: s.poId ?? fmtDate(s.poDate),
                    gapDays: s.gapDays,
                  }))}
                  margin={{ top: 6, right: 12, bottom: 0, left: -16 }}
                >
                  <CartesianGrid
                    strokeDasharray="3 3"
                    className="stroke-border"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickLine={false}
                    axisLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11 }}
                    stroke="hsl(var(--muted-foreground))"
                    tickLine={false}
                    axisLine={false}
                    width={40}
                    allowDecimals={false}
                  />
                  <Tooltip
                    contentStyle={{
                      borderRadius: 12,
                      border: "1px solid hsl(var(--border))",
                      background: "hsl(var(--popover))",
                      fontSize: 12,
                    }}
                    formatter={(v: number) => [`${v} days`, "Lead time"]}
                  />
                  <Line
                    type="monotone"
                    dataKey="gapDays"
                    stroke={CHART_COLOR}
                    strokeWidth={2}
                    dot={{ r: 3, fill: CHART_COLOR }}
                    activeDot={{ r: 5 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </CardContent>
      </Card>

      {/* Orders */}
      <Card>
        <CardHeader className="p-5 pb-2">
          <CardTitle className="flex items-center gap-2 text-base">
            <Package className="h-4 w-4 text-muted-foreground" />
            Orders
          </CardTitle>
        </CardHeader>
        <CardContent className="p-5 pt-2">
          {orders.length === 0 ? (
            <EmptyState
              icon={<Package className="h-6 w-6" />}
              title="No orders yet"
              description="Purchase orders raised against this vendor will appear here."
            />
          ) : (
            <div className="space-y-5">
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className="inline-block h-2 w-2 rounded-full bg-warning" />
                  Ordered · not delivered ({pending.length})
                </div>
                <div className="rounded-lg border">
                  <OrdersTable orders={pending} />
                </div>
              </div>
              <div>
                <div className="mb-2 flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className="inline-block h-2 w-2 rounded-full bg-success" />
                  Delivered ({delivered.length})
                </div>
                <div className="rounded-lg border">
                  <OrdersTable orders={delivered} />
                </div>
              </div>
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-3">
        {/* Attachments */}
        <Card className="lg:col-span-2">
          <CardContent className="p-5">
            <VendorAttachments vendorId={vendor.id} />
          </CardContent>
        </Card>

        {/* Onboarding & certifications */}
        <Card>
          <CardHeader className="p-5 pb-2">
            <CardTitle className="flex items-center gap-2 text-base">
              <Award className="h-4 w-4 text-muted-foreground" />
              Onboarding & certifications
            </CardTitle>
          </CardHeader>
          <CardContent className="space-y-3 p-5 pt-2 text-sm">
            <div className="flex items-center gap-2 text-muted-foreground">
              <CalendarCheck className="h-3.5 w-3.5" />
              <span>Onboarded</span>
              <span className="ml-auto font-medium text-foreground">
                {fmtDate(vendor.onboardedOn)}
              </span>
            </div>
            <Separator />
            <div>
              <div className="text-xs font-medium text-muted-foreground">
                Certifications
              </div>
              <p className="mt-1 whitespace-pre-wrap text-foreground">
                {vendor.certifications?.trim() || "—"}
              </p>
            </div>
            {vendor.notes?.trim() && (
              <>
                <Separator />
                <div>
                  <div className="text-xs font-medium text-muted-foreground">
                    Notes
                  </div>
                  <p className="mt-1 whitespace-pre-wrap text-foreground">
                    {vendor.notes}
                  </p>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
