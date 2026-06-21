import Link from "next/link";
import { ArrowUpRight, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/shared/empty-state";
import type { InsightGroup } from "@/lib/domain/insights";

const SEVERITY_ACCENT: Record<InsightGroup["severity"], string> = {
  high: "border-l-destructive",
  medium: "border-l-warning",
  low: "border-l-info",
};

const SEVERITY_BADGE: Record<
  InsightGroup["severity"],
  "destructive" | "warning" | "info"
> = {
  high: "destructive",
  medium: "warning",
  low: "info",
};

const SEVERITY_LABEL: Record<InsightGroup["severity"], string> = {
  high: "High",
  medium: "Medium",
  low: "Low",
};

function GroupCard({ group }: { group: InsightGroup }) {
  const empty = group.items.length === 0;

  if (empty) {
    return (
      <Card className="border-l-4 border-l-muted p-4 opacity-60">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              {group.title}
            </h2>
            <p className="mt-0.5 text-xs text-muted-foreground">
              {group.description}
            </p>
          </div>
          <Badge variant="muted">0</Badge>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">0 — all clear</p>
      </Card>
    );
  }

  return (
    <Card
      className={cn(
        "border-l-4 p-0 transition-shadow hover:shadow-md",
        SEVERITY_ACCENT[group.severity],
      )}
    >
      <div className="flex items-start justify-between gap-3 border-b p-4">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">
              {group.title}
            </h2>
            <Badge variant={SEVERITY_BADGE[group.severity]}>
              {group.items.length}
            </Badge>
          </div>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {group.description}
          </p>
        </div>
        <span className="shrink-0 text-[10px] font-medium uppercase tracking-wide text-muted-foreground">
          {SEVERITY_LABEL[group.severity]}
        </span>
      </div>

      <ul className="divide-y">
        {group.items.map((item) => (
          <li key={item.id}>
            <Link
              href={item.href}
              className="group flex items-center justify-between gap-3 px-4 py-3 transition-colors hover:bg-accent/50"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-1.5 text-sm font-medium text-foreground">
                  <span className="truncate group-hover:underline">
                    {item.title}
                  </span>
                  <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {item.detail}
                </p>
              </div>
              {item.meta && (
                <span className="shrink-0 rounded-md bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  {item.meta}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function InsightsView({ groups }: { groups: InsightGroup[] }) {
  const anyItems = groups.some((g) => g.items.length > 0);

  if (!anyItems) {
    return (
      <EmptyState
        icon={<ShieldCheck className="h-8 w-8" />}
        title="Nothing needs attention"
        description="No overdue work, low stock, expiring items, pending requests or stalled orders. Everything is on track."
      />
    );
  }

  // Surface groups that have items first, sorted by severity, then quiet ones.
  const order: Record<InsightGroup["severity"], number> = {
    high: 0,
    medium: 1,
    low: 2,
  };
  const sorted = [...groups].sort((a, b) => {
    const aHas = a.items.length > 0 ? 0 : 1;
    const bHas = b.items.length > 0 ? 0 : 1;
    if (aHas !== bHas) return aHas - bHas;
    return order[a.severity] - order[b.severity];
  });

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
      {sorted.map((group) => (
        <GroupCard key={group.key} group={group} />
      ))}
    </div>
  );
}
