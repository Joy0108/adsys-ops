"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  CheckCircle2,
  XCircle,
  Inbox,
  Building2,
  CalendarDays,
  Package,
  Info,
} from "lucide-react";

import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { EmptyState } from "@/components/shared/empty-state";
import { formatINR } from "@/lib/utils";
import { decideAction } from "@/app/(app)/approvals/actions";

type OrderItem = {
  id: string;
  itemName: string;
  qty: number | null;
};

type PendingOrder = {
  id: string;
  poId: string | null;
  vendorName: string | null;
  departmentName: string | null;
  createdAt: Date | string | null;
  items: OrderItem[];
  itemCount: number;
  total: number;
};

function fmtDate(value: Date | string | null): string {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function ApprovalCard({ order }: { order: PendingOrder }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  function decide(decision: "approved" | "rejected") {
    startTransition(async () => {
      const res = await decideAction(order.id, decision);
      if (res.ok) {
        toast.success(
          decision === "approved" ? "Order approved" : "Order rejected",
        );
        router.refresh();
      } else {
        toast.error(res.error ?? "Something went wrong.");
      }
    });
  }

  return (
    <Card className="overflow-hidden p-0">
      <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="font-mono text-sm font-semibold">
              {order.poId || "—"}
            </span>
            <span className="text-sm text-muted-foreground">
              {order.vendorName || "Unassigned vendor"}
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5" />
              {order.departmentName || "No department"}
            </span>
            <span className="inline-flex items-center gap-1">
              <Package className="h-3.5 w-3.5" />
              {order.itemCount} {order.itemCount === 1 ? "item" : "items"}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" />
              {fmtDate(order.createdAt)}
            </span>
          </div>

          {order.items.length > 0 && (
            <ul className="mt-3 flex flex-wrap gap-1.5">
              {order.items.map((it) => (
                <li
                  key={it.id}
                  className="rounded-md bg-accent px-2 py-1 text-xs text-accent-foreground"
                >
                  {it.itemName}
                  <span className="text-muted-foreground"> ×{it.qty ?? 1}</span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-stretch gap-3 sm:items-end">
          <div className="text-right">
            <div className="text-[11px] uppercase tracking-wide text-muted-foreground">
              Order total
            </div>
            <div className="text-lg font-semibold tracking-tight">
              {formatINR(Number(order.total))}
            </div>
          </div>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="destructive"
              disabled={isPending}
              onClick={() => decide("rejected")}
            >
              <XCircle className="h-4 w-4" />
              Reject
            </Button>
            <Button
              size="sm"
              disabled={isPending}
              onClick={() => decide("approved")}
            >
              <CheckCircle2 className="h-4 w-4" />
              Approve
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
}

export function ApprovalsList({ orders }: { orders: PendingOrder[] }) {
  if (orders.length === 0) {
    return (
      <EmptyState
        icon={<Inbox className="h-8 w-8" />}
        title="No orders awaiting approval"
        description="Draft orders created in Procurement will appear here for sign-off before they can be converted to ordered."
      />
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border border-dashed bg-card/40 px-3 py-2 text-xs text-muted-foreground">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        <span>
          Approving an order lets it be converted from a draft to ordered in
          Procurement. Rejecting keeps it from moving forward.
        </span>
      </div>
      <Separator className="opacity-0" />
      <div className="space-y-3">
        {orders.map((order) => (
          <ApprovalCard key={order.id} order={order} />
        ))}
      </div>
    </div>
  );
}
