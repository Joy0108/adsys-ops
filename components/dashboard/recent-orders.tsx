import Link from "next/link";
import { formatDistanceToNow } from "date-fns";
import { ArrowUpRight, Boxes, Truck } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { PoStatusBadge } from "@/components/shared/badges";
import { formatINR } from "@/lib/utils";

type RecentOrder = {
  id: string;
  poId: string | null;
  vendorName: string | null;
  status: string;
  itemCount: number;
  total: number;
  createdAt: Date | string;
};

function relativeTime(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return formatDistanceToNow(d, { addSuffix: true });
}

export function RecentOrders({ orders }: { orders: RecentOrder[] }) {
  return (
    <Card className="h-full">
      <CardHeader className="flex flex-row items-center justify-between gap-2 pb-3">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-info" />
            <CardTitle className="text-base">Recent orders</CardTitle>
          </div>
          <CardDescription>Latest purchase orders raised.</CardDescription>
        </div>
        <Link
          href="/procurement?tab=orders"
          className="inline-flex items-center gap-0.5 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          View all
          <ArrowUpRight className="h-3 w-3" />
        </Link>
      </CardHeader>
      <CardContent>
        {orders.length === 0 ? (
          <EmptyState
            icon={<Boxes className="h-6 w-6" />}
            title="No orders yet"
            description="Purchase orders will appear here once raised."
          />
        ) : (
          <ul className="flex flex-col divide-y">
            {orders.map((o) => (
              <li key={o.id}>
                <Link
                  href="/procurement?tab=orders"
                  className="group flex items-center gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/40"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs text-muted-foreground">
                        {o.poId ?? "—"}
                      </span>
                      <span className="truncate text-sm font-medium">
                        {o.vendorName ?? "Unknown vendor"}
                      </span>
                    </div>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span>
                        {o.itemCount} item{o.itemCount === 1 ? "" : "s"}
                      </span>
                      <span aria-hidden>·</span>
                      <span className="font-medium text-foreground/80 tabular-nums">
                        {formatINR(o.total)}
                      </span>
                      <span aria-hidden>·</span>
                      <span>{relativeTime(o.createdAt)}</span>
                    </div>
                  </div>
                  <PoStatusBadge value={o.status} />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
