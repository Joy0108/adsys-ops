"use client";

import * as React from "react";
import { Search, PackageMinus } from "lucide-react";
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
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { EmptyState } from "@/components/shared/empty-state";

export type WithdrawalRow = {
  id: string;
  movedAt: string | null;
  createdAt: Date | string;
  qtyTaken: number;
  remaining: number | null;
  notes: string | null;
  itemId: string | null;
  itemName: string | null;
  sku: string | null;
  unit: string | null;
  category: string | null;
  departmentId: string | null;
  departmentName: string | null;
  takenById: string | null;
  takenByName: string | null;
};

const ALL = "__all__";

export function WithdrawalLog({
  withdrawals,
  departments,
}: {
  withdrawals: WithdrawalRow[];
  departments: { id: string; name: string }[];
}) {
  const [query, setQuery] = React.useState("");
  const [department, setDepartment] = React.useState<string>(ALL);
  const [person, setPerson] = React.useState<string>(ALL);
  const [from, setFrom] = React.useState("");
  const [to, setTo] = React.useState("");

  // People who actually appear in the log (for the "who" filter).
  const people = React.useMemo(() => {
    const m = new Map<string, string>();
    for (const w of withdrawals) {
      if (w.takenById && w.takenByName) m.set(w.takenById, w.takenByName);
    }
    return Array.from(m, ([id, name]) => ({ id, name })).sort((a, b) =>
      a.name.localeCompare(b.name),
    );
  }, [withdrawals]);

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return withdrawals.filter((w) => {
      if (department !== ALL && w.departmentId !== department) return false;
      if (person !== ALL && w.takenById !== person) return false;
      const d = w.movedAt ?? "";
      if (from && (!d || d < from)) return false;
      if (to && (!d || d > to)) return false;
      if (q) {
        const hay = `${w.itemName ?? ""} ${w.sku ?? ""} ${w.takenByName ?? ""} ${w.notes ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [withdrawals, query, department, person, from, to]);

  const totalQty = filtered.reduce((s, w) => s + (w.qtyTaken || 0), 0);

  const csvColumns = [
    { key: "date", label: "Date", get: (r: WithdrawalRow) => r.movedAt ?? "" },
    { key: "item", label: "Item", get: (r: WithdrawalRow) => r.itemName ?? "" },
    { key: "sku", label: "SKU", get: (r: WithdrawalRow) => r.sku ?? "" },
    { key: "qty", label: "Qty taken", get: (r: WithdrawalRow) => r.qtyTaken },
    { key: "unit", label: "Unit", get: (r: WithdrawalRow) => r.unit ?? "" },
    { key: "remaining", label: "Remaining", get: (r: WithdrawalRow) => r.remaining ?? "" },
    { key: "by", label: "Withdrawn by", get: (r: WithdrawalRow) => r.takenByName ?? "" },
    { key: "department", label: "Department", get: (r: WithdrawalRow) => r.departmentName ?? "" },
    { key: "notes", label: "Notes", get: (r: WithdrawalRow) => r.notes ?? "" },
  ];

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-wrap items-center gap-3 border-b p-3">
        <div className="relative min-w-[200px] flex-1">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search item, person or notes…"
            className="pl-8"
          />
        </div>

        <Select value={department} onValueChange={setDepartment}>
          <SelectTrigger className="w-[170px]">
            <SelectValue placeholder="All departments" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All departments</SelectItem>
            {departments.map((d) => (
              <SelectItem key={d.id} value={d.id}>
                {d.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={person} onValueChange={setPerson}>
          <SelectTrigger className="w-[160px]">
            <SelectValue placeholder="Anyone" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>Anyone</SelectItem>
            {people.map((p) => (
              <SelectItem key={p.id} value={p.id}>
                {p.name}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="flex items-center gap-1.5">
          <Input
            type="date"
            value={from}
            onChange={(e) => setFrom(e.target.value)}
            className="w-[150px]"
            aria-label="From date"
          />
          <span className="text-xs text-muted-foreground">to</span>
          <Input
            type="date"
            value={to}
            onChange={(e) => setTo(e.target.value)}
            className="w-[150px]"
            aria-label="To date"
          />
        </div>

        <ExportCsvButton filename="withdrawals" columns={csvColumns} rows={filtered} />
      </div>

      <div className="flex items-center justify-between px-3 py-2 text-xs text-muted-foreground">
        <span>
          {filtered.length} withdrawal{filtered.length === 1 ? "" : "s"}
        </span>
        <span>
          Total taken: <span className="font-semibold tabular-nums text-foreground">{totalQty}</span>
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="p-6">
          <EmptyState
            icon={<PackageMinus className="h-6 w-6" />}
            title="No withdrawals match"
            description="Withdrawals logged via “Log Withdrawal” show up here. Adjust the filters or log one to begin."
          />
        </div>
      ) : (
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Date</TableHead>
              <TableHead>Item</TableHead>
              <TableHead className="text-right">Qty taken</TableHead>
              <TableHead className="text-right">Remaining</TableHead>
              <TableHead>Withdrawn by</TableHead>
              <TableHead>Department</TableHead>
              <TableHead>Notes</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.map((w) => (
              <TableRow key={w.id}>
                <TableCell className="whitespace-nowrap tabular-nums text-muted-foreground">
                  {w.movedAt ?? "—"}
                </TableCell>
                <TableCell>
                  <div className="font-medium">{w.itemName ?? "—"}</div>
                  {w.sku && (
                    <div className="font-mono text-[11px] text-muted-foreground">{w.sku}</div>
                  )}
                </TableCell>
                <TableCell className="text-right">
                  <span className="font-semibold tabular-nums">{w.qtyTaken}</span>
                  {w.unit && (
                    <span className="ml-1 text-[11px] text-muted-foreground">{w.unit}</span>
                  )}
                </TableCell>
                <TableCell className="text-right tabular-nums text-muted-foreground">
                  {w.remaining ?? "—"}
                </TableCell>
                <TableCell>
                  {w.takenByName ? (
                    w.takenByName
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell>
                  {w.departmentName ? (
                    <Badge variant="muted">{w.departmentName}</Badge>
                  ) : (
                    <span className="text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="max-w-[220px] truncate text-muted-foreground" title={w.notes ?? undefined}>
                  {w.notes ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      )}
    </Card>
  );
}
