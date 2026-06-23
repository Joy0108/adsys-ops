"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Landmark,
  HandCoins,
  Trash2,
  Search,
  ArrowUpDown,
  Info,
  Building2,
  Receipt,
} from "lucide-react";
import { toast } from "sonner";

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
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { formatINR } from "@/lib/utils";
import { cn } from "@/lib/utils";
import {
  deleteGrantAction,
  deleteReimbursementAction,
} from "@/app/(app)/grants/actions";
import { GrantDialog } from "./grant-dialog";
import {
  ReimbursementDialog,
  type ReimbursableTxn,
} from "./reimbursement-dialog";
import { ProviderManager } from "./provider-manager";

// ----------------------------------------------------------------- types
type GrantRow = {
  id: string;
  name: string;
  provider: string | null;
  value: string;
  valueNum: number;
  receivedDate: string | null;
  reflectInBalance: boolean;
  note: string | null;
};

type ReimbursementRow = {
  id: string;
  providerId: string | null;
  providerName: string | null;
  sourceType: string;
  sourceId: string | null;
  sourceLabel: string | null;
  amount: string;
  amountNum: number;
  receivedDate: string | null;
  note: string | null;
};

type ProviderRow = { id: string; name: string; notes: string | null };

type ReimbursementStats = {
  total: number;
  count: number;
  providers: number;
  byProvider: { name: string; value: number; count: number }[];
};

function fmtDate(d: string | null): string {
  return d || "—";
}

// ----------------------------------------------------------------- view
export function GrantsView({
  grants,
  providers,
  reimbursements,
  reimbursementStats,
  transactions,
}: {
  grants: GrantRow[];
  providers: ProviderRow[];
  reimbursements: ReimbursementRow[];
  reimbursementStats: ReimbursementStats;
  transactions: ReimbursableTxn[];
}) {
  return (
    <Tabs defaultValue="grants" className="w-full">
      <TabsList>
        <TabsTrigger value="grants">
          <Landmark className="mr-1.5 h-4 w-4" />
          Grants
        </TabsTrigger>
        <TabsTrigger value="reimbursements">
          <HandCoins className="mr-1.5 h-4 w-4" />
          Reimbursements
        </TabsTrigger>
      </TabsList>

      <TabsContent value="grants">
        <GrantsSection grants={grants} />
      </TabsContent>

      <TabsContent value="reimbursements">
        <ReimbursementsSection
          providers={providers}
          reimbursements={reimbursements}
          stats={reimbursementStats}
          transactions={transactions}
        />
      </TabsContent>
    </Tabs>
  );
}

// ----------------------------------------------------------------- grants
type GrantSortKey = "name" | "provider" | "value" | "receivedDate";

function GrantsSection({ grants }: { grants: GrantRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [query, setQuery] = React.useState("");
  const [sortKey, setSortKey] = React.useState<GrantSortKey>("receivedDate");
  const [asc, setAsc] = React.useState(false);

  function toggleSort(key: GrantSortKey) {
    if (key === sortKey) {
      setAsc((a) => !a);
    } else {
      setSortKey(key);
      setAsc(key === "name" || key === "provider");
    }
  }

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = q
      ? grants.filter(
          (g) =>
            g.name.toLowerCase().includes(q) ||
            (g.provider ?? "").toLowerCase().includes(q) ||
            (g.note ?? "").toLowerCase().includes(q),
        )
      : grants.slice();

    rows.sort((a, b) => {
      let cmp = 0;
      switch (sortKey) {
        case "name":
          cmp = a.name.localeCompare(b.name);
          break;
        case "provider":
          cmp = (a.provider ?? "").localeCompare(b.provider ?? "");
          break;
        case "value":
          cmp = a.valueNum - b.valueNum;
          break;
        case "receivedDate":
          cmp = (a.receivedDate ?? "").localeCompare(b.receivedDate ?? "");
          break;
      }
      return asc ? cmp : -cmp;
    });
    return rows;
  }, [grants, query, sortKey, asc]);

  function onDelete(id: string) {
    startTransition(async () => {
      const res = await deleteGrantAction(id);
      if (res.ok) {
        toast.success("Grant removed.");
        router.refresh();
      } else {
        toast.error("Could not remove grant.");
      }
    });
  }

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div>
            <CardTitle className="flex items-center gap-2 text-base">
              <Landmark className="h-4 w-4 text-muted-foreground" />
              Grants
            </CardTitle>
            <CardDescription>Grant funding on record</CardDescription>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search grants…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                className="h-9 w-[200px] pl-8"
              />
            </div>
            <ExportCsvButton
              filename="grants"
              columns={[
                { key: "name", label: "Name" },
                {
                  key: "provider",
                  label: "Provider",
                  get: (r: GrantRow) => r.provider ?? "",
                },
                {
                  key: "value",
                  label: "Value",
                  get: (r: GrantRow) => r.valueNum,
                },
                {
                  key: "receivedDate",
                  label: "Received date",
                  get: (r: GrantRow) => r.receivedDate ?? "",
                },
                {
                  key: "reflectInBalance",
                  label: "In balance",
                  get: (r: GrantRow) => (r.reflectInBalance ? "Yes" : "No"),
                },
                {
                  key: "note",
                  label: "Note",
                  get: (r: GrantRow) => r.note ?? "",
                },
              ]}
              rows={filtered}
            />
            <GrantDialog />
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="flex items-start gap-2 rounded-lg border bg-muted/30 px-3 py-2 text-xs text-muted-foreground">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
          <span>
            A grant only affects the Finance net balance when{" "}
            <span className="font-medium text-foreground">
              reflect in current balance
            </span>{" "}
            is checked (which adds a funds entry). Otherwise it shows here only.
          </span>
        </div>

        {grants.length === 0 ? (
          <EmptyState
            icon={<Landmark className="h-6 w-6" />}
            title="No grants recorded"
            description="Use “Add grant” to record grant funding for your operation."
            action={<GrantDialog />}
          />
        ) : (
          <div className="rounded-xl border">
            <Table>
              <TableHeader>
                <TableRow>
                  <SortHead
                    label="Name"
                    active={sortKey === "name"}
                    onClick={() => toggleSort("name")}
                  />
                  <SortHead
                    label="Provider"
                    active={sortKey === "provider"}
                    onClick={() => toggleSort("provider")}
                  />
                  <SortHead
                    label="Value"
                    align="right"
                    active={sortKey === "value"}
                    onClick={() => toggleSort("value")}
                  />
                  <SortHead
                    label="Received"
                    active={sortKey === "receivedDate"}
                    onClick={() => toggleSort("receivedDate")}
                  />
                  <TableHead>Status</TableHead>
                  <TableHead className="w-10" />
                </TableRow>
              </TableHeader>
              <TableBody>
                {filtered.map((g) => (
                  <TableRow key={g.id}>
                    <TableCell className="font-medium">
                      {g.name}
                      {g.note && (
                        <div className="text-xs font-normal text-muted-foreground">
                          {g.note}
                        </div>
                      )}
                    </TableCell>
                    <TableCell className="text-muted-foreground">
                      {g.provider || "—"}
                    </TableCell>
                    <TableCell className="text-right tabular-nums font-medium">
                      {formatINR(g.valueNum)}
                    </TableCell>
                    <TableCell className="whitespace-nowrap text-muted-foreground">
                      {fmtDate(g.receivedDate)}
                    </TableCell>
                    <TableCell>
                      {g.reflectInBalance ? (
                        <Badge variant="success">In balance</Badge>
                      ) : (
                        <Badge variant="muted">Tracked only</Badge>
                      )}
                    </TableCell>
                    <TableCell>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-7 w-7 text-muted-foreground hover:text-destructive"
                        onClick={() => onDelete(g.id)}
                        disabled={pending}
                        aria-label="Delete grant"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </TableCell>
                  </TableRow>
                ))}
                {filtered.length === 0 && (
                  <TableRow className="hover:bg-transparent">
                    <TableCell
                      colSpan={6}
                      className="py-8 text-center text-sm text-muted-foreground"
                    >
                      No grants match “{query}”.
                    </TableCell>
                  </TableRow>
                )}
              </TableBody>
            </Table>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function SortHead({
  label,
  active,
  onClick,
  align = "left",
}: {
  label: string;
  active: boolean;
  onClick: () => void;
  align?: "left" | "right";
}) {
  return (
    <TableHead className={align === "right" ? "text-right" : undefined}>
      <button
        type="button"
        onClick={onClick}
        className={cn(
          "inline-flex items-center gap-1 transition-colors hover:text-foreground",
          align === "right" && "flex-row-reverse",
          active ? "text-foreground" : "text-muted-foreground",
        )}
      >
        {label}
        <ArrowUpDown className="h-3 w-3" />
      </button>
    </TableHead>
  );
}

// -------------------------------------------------------- reimbursements
function ReimbursementsSection({
  providers,
  reimbursements,
  stats,
  transactions,
}: {
  providers: ProviderRow[];
  reimbursements: ReimbursementRow[];
  stats: ReimbursementStats;
  transactions: ReimbursableTxn[];
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [providerFilter, setProviderFilter] = React.useState<string>("all");

  function onDelete(id: string) {
    startTransition(async () => {
      const res = await deleteReimbursementAction(id);
      if (res.ok) {
        toast.success("Reimbursement removed.");
        router.refresh();
      } else {
        toast.error("Could not remove reimbursement.");
      }
    });
  }

  // Group reimbursements by provider id (null -> "_unassigned").
  const groups = React.useMemo(() => {
    const map = new Map<
      string,
      { id: string; name: string; rows: ReimbursementRow[]; total: number }
    >();
    // Seed from providers so empty providers still surface a card.
    for (const p of providers) {
      map.set(p.id, { id: p.id, name: p.name, rows: [], total: 0 });
    }
    for (const r of reimbursements) {
      const key = r.providerId ?? "_unassigned";
      const cur =
        map.get(key) ??
        ({
          id: key,
          name: r.providerName ?? "Unassigned",
          rows: [],
          total: 0,
        } as { id: string; name: string; rows: ReimbursementRow[]; total: number });
      cur.rows.push(r);
      cur.total += r.amountNum;
      map.set(key, cur);
    }
    return Array.from(map.values()).sort((a, b) => b.total - a.total);
  }, [providers, reimbursements]);

  const visibleGroups =
    providerFilter === "all"
      ? groups
      : groups.filter((g) => g.id === providerFilter);

  // Flat list of visible rows for the CSV export.
  const exportRows = React.useMemo(
    () =>
      visibleGroups.flatMap((g) =>
        g.rows.map((r) => ({ ...r, providerLabel: g.name })),
      ),
    [visibleGroups],
  );

  return (
    <div className="space-y-4">
      {/* Providers sub-section */}
      <Card>
        <CardHeader className="pb-3">
          <CardTitle className="flex items-center gap-2 text-base">
            <Building2 className="h-4 w-4 text-muted-foreground" />
            Providers
          </CardTitle>
          <CardDescription>
            Organisations that reimburse your expenses
          </CardDescription>
        </CardHeader>
        <CardContent>
          <ProviderManager providers={providers} />
        </CardContent>
      </Card>

      {/* Reimbursements grouped by provider */}
      <Card>
        <CardHeader className="pb-3">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
            <div>
              <CardTitle className="flex items-center gap-2 text-base">
                <HandCoins className="h-4 w-4 text-muted-foreground" />
                Reimbursements
              </CardTitle>
              <CardDescription>
                {formatINR(stats.total)} reimbursed across {stats.count}{" "}
                transaction{stats.count === 1 ? "" : "s"}
              </CardDescription>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Select value={providerFilter} onValueChange={setProviderFilter}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="All providers" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">All providers</SelectItem>
                  {providers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <ExportCsvButton
                filename="reimbursements"
                columns={[
                  {
                    key: "providerLabel",
                    label: "Provider",
                    get: (r: ReimbursementRow & { providerLabel: string }) =>
                      r.providerLabel,
                  },
                  {
                    key: "sourceLabel",
                    label: "Source",
                    get: (r: ReimbursementRow) => r.sourceLabel ?? "",
                  },
                  {
                    key: "amount",
                    label: "Amount",
                    get: (r: ReimbursementRow) => r.amountNum,
                  },
                  {
                    key: "receivedDate",
                    label: "Received date",
                    get: (r: ReimbursementRow) => r.receivedDate ?? "",
                  },
                ]}
                rows={exportRows}
              />
              <ReimbursementDialog
                providers={providers}
                transactions={transactions}
              />
            </div>
          </div>
        </CardHeader>
        <CardContent>
          {reimbursements.length === 0 ? (
            <EmptyState
              icon={<Receipt className="h-6 w-6" />}
              title="No reimbursements yet"
              description="Use “Associate reimbursement” to link a payment or expense to a provider."
            />
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {visibleGroups
                .filter((g) => g.rows.length > 0)
                .map((g) => (
                  <div
                    key={g.id}
                    className="flex flex-col rounded-xl border bg-card/50"
                  >
                    <div className="flex items-center justify-between gap-2 border-b px-4 py-3">
                      <div className="min-w-0">
                        <div className="truncate text-sm font-semibold">
                          {g.name}
                        </div>
                        <div className="text-xs text-muted-foreground">
                          {g.rows.length} reimbursement
                          {g.rows.length === 1 ? "" : "s"}
                        </div>
                      </div>
                      <div className="shrink-0 text-right">
                        <div className="text-base font-semibold tabular-nums text-success">
                          {formatINR(g.total)}
                        </div>
                        <div className="text-[11px] text-muted-foreground">
                          total
                        </div>
                      </div>
                    </div>
                    <ul className="divide-y">
                      {g.rows.map((r) => (
                        <li
                          key={r.id}
                          className="flex items-center gap-3 px-4 py-2.5"
                        >
                          <div className="min-w-0 flex-1">
                            <div className="truncate text-sm">
                              {r.sourceLabel || "—"}
                            </div>
                            <div className="text-xs text-muted-foreground">
                              {fmtDate(r.receivedDate)}
                              {r.note ? ` · ${r.note}` : ""}
                            </div>
                          </div>
                          <div className="shrink-0 text-sm font-medium tabular-nums">
                            {formatINR(r.amountNum)}
                          </div>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                            onClick={() => onDelete(r.id)}
                            disabled={pending}
                            aria-label="Delete reimbursement"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              {visibleGroups.every((g) => g.rows.length === 0) && (
                <div className="col-span-full">
                  <EmptyState
                    icon={<Receipt className="h-6 w-6" />}
                    title="No reimbursements for this provider"
                    description="Pick another provider, or associate a new reimbursement."
                  />
                </div>
              )}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
