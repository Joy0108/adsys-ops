import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  Boxes,
  CheckCircle2,
  Clock,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { cn } from "@/lib/utils";
import type { Insight } from "@/lib/domain/dashboard";

const SEVERITY_DOT: Record<Insight["severity"], string> = {
  high: "bg-destructive",
  medium: "bg-warning",
  low: "bg-muted-foreground/50",
};

const KIND_ICON: Record<Insight["kind"], React.ReactNode> = {
  delay: <Clock className="h-4 w-4" />,
  inventory: <Boxes className="h-4 w-4" />,
  approval: <AlertTriangle className="h-4 w-4" />,
  procurement: <ShoppingCart className="h-4 w-4" />,
};

export function InsightsPanel({ insights }: { insights: Insight[] }) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          <CardTitle className="text-base">AI insights</CardTitle>
        </div>
        <CardDescription>Risks and signals worth your attention right now.</CardDescription>
      </CardHeader>
      <CardContent>
        {insights.length === 0 ? (
          <EmptyState
            icon={<CheckCircle2 className="h-6 w-6 text-success" />}
            title="All clear"
            description="No risks detected across tasks, inventory, approvals, or procurement."
          />
        ) : (
          <ul className="flex flex-col divide-y">
            {insights.map((ins, i) => (
              <li key={i}>
                <Link
                  href={ins.href}
                  className="group flex items-start gap-3 rounded-lg px-2 py-3 transition-colors hover:bg-muted/40"
                >
                  <span className="relative mt-1.5 flex h-2 w-2 shrink-0">
                    <span
                      className={cn(
                        "inline-flex h-2 w-2 rounded-full",
                        SEVERITY_DOT[ins.severity],
                      )}
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="text-muted-foreground">{KIND_ICON[ins.kind]}</span>
                      <span className="truncate text-sm font-medium">{ins.title}</span>
                    </div>
                    <p className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">
                      {ins.detail}
                    </p>
                  </div>
                  <span className="mt-0.5 inline-flex items-center gap-0.5 text-[11px] font-medium text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                    View
                    <ArrowUpRight className="h-3 w-3" />
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
