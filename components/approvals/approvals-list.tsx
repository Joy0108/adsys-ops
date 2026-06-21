"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import {
  CheckCircle2,
  Clock,
  ShieldCheck,
  Slack,
  Hand,
  AlertTriangle,
} from "lucide-react";
import { toast } from "sonner";

import { cn } from "@/lib/utils";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { ApprovalStatusBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import type { listApprovals } from "@/lib/domain/approvals";
import { decideAction } from "@/app/(app)/approvals/actions";

// Derive the row shape from the domain query so it always stays in sync.
export type ApprovalRow = Awaited<ReturnType<typeof listApprovals>>[number];

const STATUS_RANK: Record<string, number> = {
  escalated: 0,
  pending: 1,
  rejected: 2,
  approved: 3,
};

function sortApprovals(items: ApprovalRow[]): ApprovalRow[] {
  return [...items].sort((a, b) => {
    // breached / escalated first
    const aHot = a.breached || a.status === "escalated" ? 0 : 1;
    const bHot = b.breached || b.status === "escalated" ? 0 : 1;
    if (aHot !== bHot) return aHot - bHot;

    const ar = STATUS_RANK[a.status ?? ""] ?? 9;
    const br = STATUS_RANK[b.status ?? ""] ?? 9;
    if (ar !== br) return ar - br;

    // most recently created first within a group
    const at = a.createdAt ? new Date(a.createdAt).getTime() : 0;
    const bt = b.createdAt ? new Date(b.createdAt).getTime() : 0;
    return bt - at;
  });
}

function SourceBadge({ source }: { source: string | null }) {
  if (source === "slack") {
    return (
      <Badge variant="info" className="gap-1">
        <Slack className="size-3" />
        Slack
      </Badge>
    );
  }
  return (
    <Badge variant="muted" className="gap-1">
      <Hand className="size-3" />
      Manual
    </Badge>
  );
}

function SlaChip({ row }: { row: ApprovalRow }) {
  const hot = row.breached || row.status === "escalated";
  if (hot) {
    return (
      <span className="inline-flex items-center gap-1 rounded-md bg-destructive/15 px-2 py-0.5 text-xs font-medium text-destructive">
        <AlertTriangle className="size-3" />
        SLA breached
      </span>
    );
  }
  if (row.hoursLeft == null) return null;
  const urgent = row.hoursLeft < 24;
  const label =
    row.hoursLeft >= 0 ? `${row.hoursLeft}h left` : `${Math.abs(row.hoursLeft)}h over`;
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-xs font-medium",
        urgent
          ? "bg-warning/15 text-warning"
          : "bg-muted text-muted-foreground",
      )}
    >
      <Clock className="size-3" />
      {label}
    </span>
  );
}

function ApprovalCard({
  row,
  canApprove,
}: {
  row: ApprovalRow;
  canApprove: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  const actionable =
    canApprove && (row.status === "pending" || row.status === "escalated");

  function decide(decision: "approved" | "rejected") {
    startTransition(async () => {
      try {
        await decideAction(row.id, decision);
        toast.success(
          decision === "approved" ? "Approval granted" : "Request rejected",
          { description: row.entityLabel ?? undefined },
        );
        router.refresh();
      } catch {
        toast.error("Could not record decision. Please try again.");
      }
    });
  }

  return (
    <Card className="p-4 transition-shadow hover:shadow-md">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="truncate font-medium text-foreground">
              {row.entityLabel ?? "Untitled request"}
            </span>
            <ApprovalStatusBadge value={row.status} />
            <SourceBadge source={row.source} />
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
            {row.entityType && (
              <span className="capitalize">{row.entityType.replace(/_/g, " ")}</span>
            )}
            <span className="inline-flex items-center gap-1">
              <ShieldCheck className="size-3" />
              {row.approverName ?? "Unassigned"}
            </span>
            {row.createdAt && (
              <span>
                {formatDistanceToNow(new Date(row.createdAt), { addSuffix: true })}
              </span>
            )}
            <SlaChip row={row} />
          </div>
          {row.note && (
            <p className="text-xs text-muted-foreground">
              <span className="font-medium text-foreground/80">Note:</span> {row.note}
            </p>
          )}
        </div>

        {actionable && (
          <div className="flex shrink-0 items-center gap-2">
            <Button
              size="sm"
              variant="destructive"
              disabled={pending}
              onClick={() => decide("rejected")}
            >
              Reject
            </Button>
            <Button
              size="sm"
              disabled={pending}
              onClick={() => decide("approved")}
            >
              <CheckCircle2 className="size-4" />
              Approve
            </Button>
          </div>
        )}
      </div>
    </Card>
  );
}

export function ApprovalsList({
  items,
  canApprove,
}: {
  items: ApprovalRow[];
  canApprove: boolean;
}) {
  const sorted = React.useMemo(() => sortApprovals(items), [items]);

  if (sorted.length === 0) {
    return (
      <EmptyState
        icon={<ShieldCheck className="size-8" />}
        title="No approvals to show"
        description="Sign-off requests from Slack and the ops modules will land here. You're all caught up."
      />
    );
  }

  return (
    <div className="space-y-3">
      {sorted.map((row) => (
        <ApprovalCard key={row.id} row={row} canApprove={canApprove} />
      ))}
    </div>
  );
}
