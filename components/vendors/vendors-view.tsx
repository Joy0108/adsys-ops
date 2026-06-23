"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  Star,
  Building2,
  ArrowUpDown,
  ArrowUp,
  ArrowDown,
  Wallet,
} from "lucide-react";

import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { ImportCsvDialog } from "@/components/shared/import-csv-dialog";
import { importVendorsAction } from "@/app/(app)/vendors/actions";
import { EmptyState } from "@/components/shared/empty-state";
import { cn, formatINR } from "@/lib/utils";
import { VendorDetail } from "./vendor-detail";

type VendorRow = {
  id: string;
  name: string;
  city: string | null;
  status: string | null;
  rating: number | null;
  contactPerson: string | null;
  phone: string | null;
  email: string | null;
  defaultPaymentTerms: string | null;
  onboardedOn: string | null;
  certifications: string | null;
  ordersTotal: number;
  delivered: number;
  pending: number;
  orderedValue: number;
  paid: number;
  outstanding: number;
  avgLeadTime: number | null;
};

type Owed = { id: string; name: string; outstanding: number; pending: number };

const STATUS_BADGE: Record<string, { label: string; variant: any }> = {
  active: { label: "Active", variant: "success" },
  onboarding: { label: "Onboarding", variant: "info" },
  inactive: { label: "Inactive", variant: "muted" },
};

type SortKey = "name" | "outstanding" | "orders";

function MiniStars({ rating }: { rating: number | null }) {
  if (rating == null) return null;
  return (
    <span className="inline-flex items-center gap-0.5 text-amber-400">
      <Star className="h-3 w-3 fill-amber-400" />
      <span className="text-[11px] tabular-nums text-muted-foreground">
        {rating}
      </span>
    </span>
  );
}

export function VendorsView({
  vendors,
  owed,
  selectedId,
  detail,
}: {
  vendors: VendorRow[];
  owed: Owed[];
  selectedId: string | null;
  detail: any | null;
}) {
  const router = useRouter();
  const [q, setQ] = React.useState("");
  const [status, setStatus] = React.useState("all");
  const [sortKey, setSortKey] = React.useState<SortKey>("name");
  const [asc, setAsc] = React.useState(true);

  const filtered = React.useMemo(() => {
    const needle = q.trim().toLowerCase();
    let rows = vendors.filter((v) => {
      if (status !== "all" && (v.status ?? "") !== status) return false;
      if (!needle) return true;
      return (
        v.name.toLowerCase().includes(needle) ||
        (v.city ?? "").toLowerCase().includes(needle)
      );
    });
    rows = [...rows].sort((a, b) => {
      let cmp = 0;
      if (sortKey === "name") cmp = a.name.localeCompare(b.name);
      else if (sortKey === "outstanding") cmp = a.outstanding - b.outstanding;
      else cmp = a.ordersTotal - b.ordersTotal;
      return asc ? cmp : -cmp;
    });
    return rows;
  }, [vendors, q, status, sortKey, asc]);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setAsc((p) => !p);
    } else {
      setSortKey(key);
      setAsc(key === "name");
    }
  }

  function select(id: string) {
    const params = new URLSearchParams();
    params.set("id", id);
    router.push(`/vendors?${params.toString()}`);
  }

  const SortIcon = ({ k }: { k: SortKey }) =>
    sortKey !== k ? (
      <ArrowUpDown className="h-3 w-3 opacity-50" />
    ) : asc ? (
      <ArrowUp className="h-3 w-3" />
    ) : (
      <ArrowDown className="h-3 w-3" />
    );

  const csvColumns = [
    { key: "name", label: "Name" },
    { key: "status", label: "Status" },
    { key: "city", label: "City" },
    { key: "ordersTotal", label: "Orders" },
    { key: "delivered", label: "Delivered" },
    { key: "pending", label: "Pending" },
    {
      key: "orderedValue",
      label: "Ordered value",
      get: (v: VendorRow) => v.orderedValue,
    },
    { key: "paid", label: "Paid", get: (v: VendorRow) => v.paid },
    {
      key: "outstanding",
      label: "Outstanding",
      get: (v: VendorRow) => v.outstanding,
    },
    {
      key: "avgLeadTime",
      label: "Avg lead time",
      get: (v: VendorRow) => (v.avgLeadTime != null ? `${v.avgLeadTime} days` : ""),
    },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-[360px_minmax(0,1fr)]">
      {/* Left: list + we owe */}
      <div className="space-y-4">
        <Card>
          <CardContent className="space-y-3 p-3">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search name or city…"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                className="pl-8"
              />
            </div>

            <div className="flex items-center gap-2">
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger className="h-8 flex-1 text-xs">
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All statuses</SelectItem>
                  <SelectItem value="active">Active</SelectItem>
                  <SelectItem value="onboarding">Onboarding</SelectItem>
                  <SelectItem value="inactive">Inactive</SelectItem>
                </SelectContent>
              </Select>
              <ExportCsvButton
                filename="vendors"
                columns={csvColumns}
                rows={filtered}
                label="CSV"
              />
              <ImportCsvDialog
                title="Import vendors"
                description="Add vendors from a CSV. Existing vendors (by name) are skipped."
                templateHeaders={["Name", "Contact person", "Phone", "Email", "City", "Payment terms", "Lead time days", "Status", "Rating", "Onboarded on", "Certifications", "Notes"]}
                sampleRow={{ Name: "Acme Supplies", "Contact person": "Jane Doe", Phone: "+91 90000 00000", Email: "sales@acme.example", City: "Pune", "Payment terms": "Net 30", "Lead time days": "5", Status: "active", Rating: "4" }}
                action={importVendorsAction}
                label="Import"
              />
            </div>

            <div className="flex items-center gap-1 text-xs">
              <span className="text-muted-foreground">Sort:</span>
              {(
                [
                  ["name", "Name"],
                  ["outstanding", "Owed"],
                  ["orders", "Orders"],
                ] as [SortKey, string][]
              ).map(([k, label]) => (
                <Button
                  key={k}
                  size="sm"
                  variant={sortKey === k ? "secondary" : "ghost"}
                  className="h-7 gap-1 px-2 text-xs"
                  onClick={() => toggleSort(k)}
                >
                  {label}
                  <SortIcon k={k} />
                </Button>
              ))}
            </div>

            <div className="-mx-1 max-h-[60vh] space-y-1 overflow-y-auto px-1">
              {filtered.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted-foreground">
                  No vendors match.
                </p>
              ) : (
                filtered.map((v) => {
                  const meta =
                    STATUS_BADGE[v.status ?? ""] ?? {
                      label: v.status ?? "—",
                      variant: "muted",
                    };
                  const isSel = v.id === selectedId;
                  return (
                    <button
                      key={v.id}
                      onClick={() => select(v.id)}
                      className={cn(
                        "w-full rounded-lg border px-3 py-2.5 text-left transition-colors hover:bg-accent",
                        isSel
                          ? "border-primary/40 bg-accent"
                          : "border-transparent",
                      )}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-medium">
                          {v.name}
                        </span>
                        <Badge variant={meta.variant} className="shrink-0">
                          {meta.label}
                        </Badge>
                      </div>
                      <div className="mt-1 flex items-center justify-between gap-2 text-xs text-muted-foreground">
                        <span className="flex items-center gap-2">
                          <span>{v.ordersTotal} orders</span>
                          <MiniStars rating={v.rating} />
                        </span>
                        <span
                          className={cn(
                            "tabular-nums",
                            v.outstanding > 0 &&
                              "font-semibold text-warning",
                          )}
                        >
                          {formatINR(v.outstanding)}
                        </span>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </CardContent>
        </Card>

        {/* We owe */}
        <Card>
          <CardContent className="p-4">
            <div className="mb-3 flex items-center gap-2">
              <Wallet className="h-4 w-4 text-warning" />
              <span className="text-sm font-medium">We owe</span>
            </div>
            {owed.length === 0 ? (
              <p className="py-3 text-center text-xs text-muted-foreground">
                Nothing outstanding. All caught up.
              </p>
            ) : (
              <div className="space-y-1">
                {owed.map((o) => (
                  <button
                    key={o.id}
                    onClick={() => select(o.id)}
                    className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent"
                  >
                    <span className="truncate text-muted-foreground">
                      {o.name}
                    </span>
                    <span className="shrink-0 font-medium tabular-nums text-warning">
                      {formatINR(o.outstanding)}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Right: detail */}
      <div>
        {detail ? (
          <VendorDetail detail={detail} />
        ) : (
          <Card className="h-full">
            <CardContent className="flex h-full items-center justify-center p-6">
              <EmptyState
                icon={<Building2 className="h-7 w-7" />}
                title={
                  vendors.length === 0
                    ? "No vendors yet"
                    : "Select a vendor"
                }
                description={
                  vendors.length === 0
                    ? "Add your first supplier to start tracking orders, payments and lead times."
                    : "Pick a vendor from the list to see orders, lead-time analysis, payments owed and documents."
                }
              />
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
