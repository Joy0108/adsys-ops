"use client";

import * as React from "react";
import { format } from "date-fns";
import {
  Search,
  ChevronDown,
  ChevronRight,
  ListChecks,
  LayoutGrid,
  Rows3,
  Trash2,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { PriorityBadge } from "@/components/shared/badges";
import { EmptyState } from "@/components/shared/empty-state";
import { ExportCsvButton } from "@/components/shared/export-csv-button";
import { cn, initials } from "@/lib/utils";
import { WORK_STATUS, PRIORITY } from "@/lib/domain/labels";
import type { WorkItemView } from "@/lib/domain/work-items";
import { TaskStatusSelect } from "@/components/tasks/task-status-select";
import { deleteTaskAction } from "@/app/(app)/tasks/actions";

type Group = {
  departmentId: string | null;
  departmentName: string;
  departmentColor: string | null;
  items: WorkItemView[];
};

type Department = { id: string; name: string; color: string | null };
type UserOption = { id: string; name: string; role: string };

const KANBAN_COLUMNS = [
  "todo",
  "in_progress",
  "waiting",
  "delayed",
  "done",
] as const;

const STATUS_FILTERS = [
  "todo",
  "in_progress",
  "waiting",
  "delayed",
  "blocked",
  "done",
] as const;

const COLUMN_TONE: Record<string, string> = {
  todo: "bg-muted-foreground",
  in_progress: "bg-info",
  waiting: "bg-warning",
  delayed: "bg-destructive",
  done: "bg-success",
};

function fallbackOwner(item: WorkItemView): string {
  return item.ownerText || "Unassigned";
}

function searchHaystack(item: WorkItemView): string {
  const people = item.assignees.map((a) => a.name).join(" ");
  return `${item.title} ${item.notes ?? ""} ${people} ${fallbackOwner(item)}`.toLowerCase();
}

/**
 * Overlapping avatar stack of assignees with name tooltips. Falls back to the
 * free-text owner / "Unassigned" when there are no linked users.
 */
function AssigneeStack({
  item,
  size = "md",
}: {
  item: WorkItemView;
  size?: "sm" | "md";
}) {
  const dims = size === "sm" ? "h-5 w-5 text-[9px]" : "h-6 w-6 text-[10px]";

  if (item.assignees.length === 0) {
    const label = fallbackOwner(item);
    const unassigned = label === "Unassigned";
    return (
      <span className="flex min-w-0 items-center gap-2">
        <Avatar className={dims}>
          <AvatarFallback
            className={cn(unassigned && "bg-muted/60 text-muted-foreground")}
          >
            {unassigned ? "?" : initials(label)}
          </AvatarFallback>
        </Avatar>
        <span
          className={cn(
            "truncate text-xs",
            unassigned ? "text-muted-foreground" : "text-foreground",
          )}
        >
          {label}
        </span>
      </span>
    );
  }

  const shown = item.assignees.slice(0, 4);
  const extra = item.assignees.length - shown.length;

  return (
    <TooltipProvider delayDuration={200}>
      <span className="flex items-center -space-x-2">
        {shown.map((a) => (
          <Tooltip key={a.id}>
            <TooltipTrigger asChild>
              <Avatar
                className={cn(dims, "ring-2 ring-background")}
              >
                <AvatarFallback>{initials(a.name)}</AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent>{a.name}</TooltipContent>
          </Tooltip>
        ))}
        {extra > 0 && (
          <Tooltip>
            <TooltipTrigger asChild>
              <Avatar className={cn(dims, "ring-2 ring-background")}>
                <AvatarFallback className="bg-muted text-muted-foreground">
                  +{extra}
                </AvatarFallback>
              </Avatar>
            </TooltipTrigger>
            <TooltipContent>
              {item.assignees
                .slice(4)
                .map((a) => a.name)
                .join(", ")}
            </TooltipContent>
          </Tooltip>
        )}
      </span>
    </TooltipProvider>
  );
}

function DelayChip({ days }: { days: number | null }) {
  if (days == null || days <= 0) return null;
  return (
    <span className="inline-flex items-center rounded-md bg-destructive/15 px-1.5 py-0.5 text-[11px] font-medium text-destructive">
      +{days}d
    </span>
  );
}

function DueDate({ value }: { value: string | null }) {
  if (!value) return <span className="text-xs text-muted-foreground">—</span>;
  const d = new Date(value);
  if (Number.isNaN(d.getTime()))
    return <span className="text-xs text-muted-foreground">—</span>;
  return <span className="text-xs text-muted-foreground">{format(d, "d MMM")}</span>;
}

function DeleteTaskButton({ id, title }: { id: string; title: string }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  function onDelete() {
    if (!window.confirm(`Delete "${title}"? This cannot be undone.`)) return;
    startTransition(async () => {
      const res = await deleteTaskAction(id);
      if (res.ok) {
        toast.success("Task deleted");
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not delete task");
      }
    });
  }

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      className="h-7 w-7 text-muted-foreground hover:text-destructive"
      onClick={onDelete}
      disabled={isPending}
      aria-label="Delete task"
    >
      <Trash2 className="h-3.5 w-3.5" />
    </Button>
  );
}

function DeptDot({ color }: { color: string | null }) {
  return (
    <span
      className="h-2.5 w-2.5 shrink-0 rounded-full"
      style={{ backgroundColor: color ?? "hsl(var(--muted-foreground))" }}
    />
  );
}

export function TaskBoard({
  groups,
  departments,
  users,
  defaultView = "list",
}: {
  groups: Group[];
  stats?: unknown;
  departments?: Department[];
  users?: UserOption[];
  defaultView?: "list" | "kanban";
}) {
  void departments;
  void users;
  const [view, setView] = React.useState<"list" | "kanban">(defaultView);
  const [query, setQuery] = React.useState("");
  const [statusFilter, setStatusFilter] = React.useState<string>("all");
  const [collapsed, setCollapsed] = React.useState<Record<string, boolean>>({});

  const filteredGroups = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    return groups
      .map((g) => ({
        ...g,
        items: g.items.filter((it) => {
          if (statusFilter !== "all" && it.status !== statusFilter) return false;
          if (!q) return true;
          return searchHaystack(it).includes(q);
        }),
      }))
      .filter((g) => g.items.length > 0);
  }, [groups, query, statusFilter]);

  const allItems = React.useMemo(
    () => filteredGroups.flatMap((g) => g.items),
    [filteredGroups],
  );

  const totalVisible = allItems.length;

  // Flatten every group (unfiltered) into rows for CSV export.
  const exportRows = React.useMemo(
    () =>
      groups.flatMap((g) =>
        g.items.map((it) => ({
          title: it.title,
          department: g.departmentName,
          assignees:
            it.assignees.length > 0
              ? it.assignees.map((a) => a.name).join("; ")
              : fallbackOwner(it),
          priority: PRIORITY[it.priority]?.label ?? it.priority,
          status: WORK_STATUS[it.status]?.label ?? it.status,
          dueDate: it.dueDate ?? "",
          delayDays: it.delayDays ?? 0,
        })),
      ),
    [groups],
  );

  function toggle(key: string) {
    setCollapsed((c) => ({ ...c, [key]: !c[key] }));
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-1 flex-wrap items-center gap-2">
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tasks, people…"
              className="pl-8"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[160px]">
              <SelectValue placeholder="All statuses" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {STATUS_FILTERS.map((s) => (
                <SelectItem key={s} value={s}>
                  {WORK_STATUS[s]?.label ?? s}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div className="flex items-center gap-2">
          <ExportCsvButton
            filename="tasks"
            columns={[
              { key: "title", label: "Title" },
              { key: "department", label: "Department" },
              { key: "assignees", label: "Assignees" },
              { key: "priority", label: "Priority" },
              { key: "status", label: "Status" },
              { key: "dueDate", label: "Due date" },
              { key: "delayDays", label: "Delay days" },
            ]}
            rows={exportRows}
          />

          <Tabs
            value={view}
            onValueChange={(v) => setView(v as "list" | "kanban")}
          >
            <TabsList>
              <TabsTrigger value="list" className="gap-1.5">
                <Rows3 className="h-3.5 w-3.5" />
                List
              </TabsTrigger>
              <TabsTrigger value="kanban" className="gap-1.5">
                <LayoutGrid className="h-3.5 w-3.5" />
                Kanban
              </TabsTrigger>
            </TabsList>
          </Tabs>
        </div>
      </div>

      {totalVisible === 0 ? (
        <EmptyState
          icon={<ListChecks className="h-8 w-8" />}
          title={
            query || statusFilter !== "all"
              ? "No tasks match your filters"
              : "No tasks yet"
          }
          description={
            query || statusFilter !== "all"
              ? "Try clearing the search or status filter."
              : "Create your first task to start tracking work across departments."
          }
        />
      ) : view === "list" ? (
        <div className="space-y-4">
          {filteredGroups.map((g) => {
            const key = g.departmentId ?? "none";
            const isCollapsed = collapsed[key];
            return (
              <div
                key={key}
                className="overflow-hidden rounded-xl border bg-card"
              >
                <button
                  type="button"
                  onClick={() => toggle(key)}
                  className="flex w-full items-center gap-2 px-4 py-3 text-left transition-colors hover:bg-muted/40"
                >
                  {isCollapsed ? (
                    <ChevronRight className="h-4 w-4 text-muted-foreground" />
                  ) : (
                    <ChevronDown className="h-4 w-4 text-muted-foreground" />
                  )}
                  <DeptDot color={g.departmentColor} />
                  <span className="text-sm font-medium">{g.departmentName}</span>
                  <span className="rounded-md bg-muted px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {g.items.length}
                  </span>
                </button>

                {!isCollapsed && (
                  <Table>
                    <TableHeader>
                      <TableRow className="hover:bg-transparent">
                        <TableHead className="min-w-[260px]">Task</TableHead>
                        <TableHead>Assignees</TableHead>
                        <TableHead>Priority</TableHead>
                        <TableHead>Status</TableHead>
                        <TableHead>Due</TableHead>
                        <TableHead className="w-10" />
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {g.items.map((it) => (
                        <TableRow key={it.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <span className="font-medium">{it.title}</span>
                              <DelayChip days={it.delayDays} />
                            </div>
                            {it.notes && (
                              <p className="mt-0.5 max-w-md truncate text-xs text-muted-foreground">
                                {it.notes}
                              </p>
                            )}
                          </TableCell>
                          <TableCell>
                            <AssigneeStack item={it} />
                          </TableCell>
                          <TableCell>
                            <PriorityBadge value={it.priority} />
                          </TableCell>
                          <TableCell>
                            <TaskStatusSelect id={it.id} status={it.status} />
                          </TableCell>
                          <TableCell>
                            <DueDate value={it.dueDate} />
                          </TableCell>
                          <TableCell>
                            <DeleteTaskButton id={it.id} title={it.title} />
                          </TableCell>
                        </TableRow>
                      ))}
                    </TableBody>
                  </Table>
                )}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {KANBAN_COLUMNS.map((col) => {
            const cards = allItems.filter((it) => it.status === col);
            return (
              <div
                key={col}
                className="flex flex-col rounded-xl border bg-muted/30"
              >
                <div className="flex items-center gap-2 px-3 py-2.5">
                  <span
                    className={cn(
                      "h-2 w-2 rounded-full",
                      COLUMN_TONE[col] ?? "bg-muted-foreground",
                    )}
                  />
                  <span className="text-xs font-semibold">
                    {WORK_STATUS[col]?.label ?? col}
                  </span>
                  <span className="ml-auto rounded-md bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground">
                    {cards.length}
                  </span>
                </div>
                <div className="flex flex-col gap-2 px-2 pb-2">
                  {cards.length === 0 ? (
                    <p className="px-1 py-4 text-center text-[11px] text-muted-foreground">
                      Nothing here
                    </p>
                  ) : (
                    cards.map((it) => (
                      <div
                        key={it.id}
                        className="rounded-lg border bg-card p-2.5 shadow-sm transition-shadow hover:shadow-md"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <p className="text-xs font-medium leading-snug">
                            {it.title}
                          </p>
                          <DelayChip days={it.delayDays} />
                        </div>
                        {it.notes && (
                          <p className="mt-1 line-clamp-2 text-[11px] text-muted-foreground">
                            {it.notes}
                          </p>
                        )}
                        <div className="mt-2 flex items-center justify-between gap-2">
                          <span className="flex min-w-0 items-center gap-1.5">
                            <DeptDot color={it.departmentColor} />
                            <AssigneeStack item={it} size="sm" />
                          </span>
                          <PriorityBadge value={it.priority} />
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
