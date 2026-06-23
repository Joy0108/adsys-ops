"use client";

import * as React from "react";
import { formatDistanceToNow } from "date-fns";
import {
  Activity as ActivityIcon,
  ArrowDownToLine,
  ArrowRightLeft,
  Ban,
  CheckCircle2,
  CornerUpLeft,
  Pencil,
  Plus,
  Search,
  Trash2,
  Undo2,
  XCircle,
} from "lucide-react";

import type { ActivityRow } from "@/lib/domain/activity";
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
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { cn, titleCase } from "@/lib/utils";

const ENTITY_LABEL: Record<string, string> = {
  work_item: "Task",
  purchase_request: "Purchase request",
  purchase_order: "Order",
  order_payment: "Payment",
  inventory_item: "Inventory item",
  inventory_alert: "Inventory alert",
  vendor: "Vendor",
  department: "Department",
  cash_entry: "Funds entry",
  attachment: "Attachment",
  notification_recipient: "Notification",
};

function entityLabel(type: string): string {
  return ENTITY_LABEL[type] ?? titleCase(type);
}

const ACTION_LABEL: Record<string, string> = {
  create: "Created",
  update: "Updated",
  delete: "Deleted",
  status: "Status change",
  withdraw: "Withdrawal",
  receive: "Received",
  reverse: "Reversed",
  resolve: "Resolved",
  approved: "Approved",
  rejected: "Rejected",
  confirm: "Confirmed",
  undo: "Undid",
};

function actionLabel(action: string): string {
  return ACTION_LABEL[action] ?? titleCase(action);
}

type IconTone = {
  icon: React.ComponentType<{ className?: string }>;
  tone: string;
};

function actionVisual(action: string): IconTone {
  switch (action) {
    case "create":
      return { icon: Plus, tone: "bg-success/15 text-success" };
    case "update":
      return { icon: Pencil, tone: "bg-info/15 text-info" };
    case "delete":
      return { icon: Trash2, tone: "bg-destructive/15 text-destructive" };
    case "status":
      return { icon: ArrowRightLeft, tone: "bg-info/15 text-info" };
    case "approved":
    case "confirm":
    case "resolve":
      return { icon: CheckCircle2, tone: "bg-success/15 text-success" };
    case "rejected":
      return { icon: XCircle, tone: "bg-destructive/15 text-destructive" };
    case "receive":
      return { icon: ArrowDownToLine, tone: "bg-success/15 text-success" };
    case "withdraw":
      return { icon: CornerUpLeft, tone: "bg-warning/15 text-warning" };
    case "reverse":
      return { icon: Undo2, tone: "bg-warning/15 text-warning" };
    case "undo":
      return { icon: Undo2, tone: "bg-muted text-muted-foreground" };
    default:
      return { icon: ActivityIcon, tone: "bg-muted text-muted-foreground" };
  }
}

function who(row: ActivityRow): string {
  return row.actorName ?? row.actorText ?? "Someone";
}

const ALL = "__all__";

export function ActivityFeed({ rows }: { rows: ActivityRow[] }) {
  const [query, setQuery] = React.useState("");
  const [action, setAction] = React.useState<string>(ALL);
  const [entity, setEntity] = React.useState<string>(ALL);

  const actionOptions = React.useMemo(
    () => Array.from(new Set(rows.map((r) => r.action))).sort(),
    [rows],
  );
  const entityOptions = React.useMemo(
    () => Array.from(new Set(rows.map((r) => r.entityType))).sort(),
    [rows],
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return rows.filter((r) => {
      if (action !== ALL && r.action !== action) return false;
      if (entity !== ALL && r.entityType !== entity) return false;
      if (q && !r.summary.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [rows, query, action, entity]);

  const csvColumns = React.useMemo(
    () => [
      { key: "when", label: "When", get: (r: ActivityRow) => new Date(r.at).toISOString() },
      { key: "who", label: "Who", get: (r: ActivityRow) => who(r) },
      { key: "action", label: "Action", get: (r: ActivityRow) => actionLabel(r.action) },
      { key: "entity", label: "Entity", get: (r: ActivityRow) => entityLabel(r.entityType) },
      { key: "item", label: "Item", get: (r: ActivityRow) => r.label },
    ],
    [],
  );

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative w-full sm:max-w-xs">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search activity…"
            className="pl-9"
          />
        </div>

        <Select value={action} onValueChange={setAction}>
          <SelectTrigger className="w-full sm:w-44">
            <SelectValue placeholder="All actions" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All actions</SelectItem>
            {actionOptions.map((a) => (
              <SelectItem key={a} value={a}>
                {actionLabel(a)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <Select value={entity} onValueChange={setEntity}>
          <SelectTrigger className="w-full sm:w-48">
            <SelectValue placeholder="All entities" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL}>All entities</SelectItem>
            {entityOptions.map((e) => (
              <SelectItem key={e} value={e}>
                {entityLabel(e)}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>

        <div className="sm:ml-auto">
          <ExportCsvButton
            filename="activity"
            columns={csvColumns}
            rows={filtered}
          />
        </div>
      </div>

      {filtered.length === 0 ? (
        <EmptyState
          icon={<ActivityIcon className="h-8 w-8" />}
          title={rows.length === 0 ? "No activity yet" : "No matching activity"}
          description={
            rows.length === 0
              ? "Changes across the system will show up here as they happen."
              : "Try a different search term or clear the filters."
          }
        />
      ) : (
        <Card className="glass overflow-hidden p-0">
          <TooltipProvider delayDuration={200}>
            <ol className="divide-y">
              {filtered.map((row) => {
                const { icon: Icon, tone } = actionVisual(row.action);
                const at = new Date(row.at);
                return (
                  <li
                    key={row.id}
                    className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-accent/40"
                  >
                    <span
                      className={cn(
                        "mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full",
                        tone,
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </span>

                    <div className="min-w-0 flex-1">
                      <p className="text-sm leading-snug text-foreground">
                        {row.summary}
                      </p>
                      <div className="mt-1 flex items-center gap-2">
                        <Badge variant="muted" className="font-normal">
                          {entityLabel(row.entityType)}
                        </Badge>
                      </div>
                    </div>

                    <Tooltip>
                      <TooltipTrigger asChild>
                        <time
                          dateTime={at.toISOString()}
                          className="mt-0.5 shrink-0 whitespace-nowrap text-xs text-muted-foreground"
                        >
                          {formatDistanceToNow(at, { addSuffix: true })}
                        </time>
                      </TooltipTrigger>
                      <TooltipContent>{at.toLocaleString()}</TooltipContent>
                    </Tooltip>
                  </li>
                );
              })}
            </ol>
          </TooltipProvider>
        </Card>
      )}

      <p className="text-xs text-muted-foreground">
        Showing {filtered.length} of {rows.length} event
        {rows.length === 1 ? "" : "s"}
      </p>
    </div>
  );
}
