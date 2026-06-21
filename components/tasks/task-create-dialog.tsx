"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from "@/components/ui/dialog";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { titleCase } from "@/lib/utils";
import {
  AssigneePicker,
  type AssigneeOption,
} from "@/components/tasks/assignee-picker";
import { createTasksBulkAction } from "@/app/(app)/tasks/actions";

type Department = { id: string; name: string; color: string | null };

const NONE = "__none__";
const PRIORITIES = ["low", "medium", "high", "urgent"] as const;
const STATUSES = [
  "todo",
  "in_progress",
  "waiting",
  "delayed",
  "blocked",
  "done",
] as const;

type Row = { key: number; title: string; assigneeIds: string[] };

let rowSeq = 0;
function newRow(): Row {
  return { key: rowSeq++, title: "", assigneeIds: [] };
}

export function TaskCreateDialog({
  departments,
  users,
  autoOpen = false,
}: {
  departments: Department[];
  users: AssigneeOption[];
  autoOpen?: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(autoOpen);
  const [isPending, startTransition] = React.useTransition();

  // shared fields
  const [departmentId, setDepartmentId] = React.useState(NONE);
  const [priority, setPriority] = React.useState("medium");
  const [status, setStatus] = React.useState("todo");
  const [dueDate, setDueDate] = React.useState("");

  // dynamic task rows
  const [rows, setRows] = React.useState<Row[]>(() => [newRow()]);

  function reset() {
    setDepartmentId(NONE);
    setPriority("medium");
    setStatus("todo");
    setDueDate("");
    setRows([newRow()]);
  }

  function handleOpenChange(next: boolean) {
    setOpen(next);
    if (!next) reset();
  }

  function updateRow(key: number, patch: Partial<Row>) {
    setRows((rs) => rs.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  }

  function addRow() {
    setRows((rs) => [...rs, newRow()]);
  }

  function removeRow(key: number) {
    setRows((rs) => (rs.length <= 1 ? rs : rs.filter((r) => r.key !== key)));
  }

  const validCount = rows.filter((r) => r.title.trim()).length;

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (validCount === 0) {
      toast.error("Add at least one task with a title.");
      return;
    }
    startTransition(async () => {
      const res = await createTasksBulkAction({
        shared: {
          departmentId: departmentId === NONE ? null : departmentId,
          priority,
          status,
          dueDate: dueDate || null,
        },
        rows: rows
          .filter((r) => r.title.trim())
          .map((r) => ({ title: r.title.trim(), assigneeIds: r.assigneeIds })),
      });
      if (res.ok) {
        toast.success(
          `Created ${res.count} task${res.count === 1 ? "" : "s"}`,
        );
        handleOpenChange(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not create tasks");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogTrigger asChild>
        <Button size="sm">
          <Plus className="h-4 w-4" />
          New Tasks
        </Button>
      </DialogTrigger>
      <DialogContent className="sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New tasks</DialogTitle>
          <DialogDescription>
            Set shared details once, then add as many tasks as you like — each
            can have its own people.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-5">
          {/* Shared fields */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="grid gap-1.5">
              <Label>Department</Label>
              <Select value={departmentId} onValueChange={setDepartmentId}>
                <SelectTrigger>
                  <SelectValue placeholder="Unassigned" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>Unassigned</SelectItem>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      <span className="flex items-center gap-2">
                        {d.color && (
                          <span
                            className="h-2 w-2 shrink-0 rounded-full"
                            style={{ backgroundColor: d.color }}
                          />
                        )}
                        {d.name}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {PRIORITIES.map((p) => (
                    <SelectItem key={p} value={p}>
                      {titleCase(p)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {STATUSES.map((s) => (
                    <SelectItem key={s} value={s}>
                      {titleCase(s)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="task-due">Due date</Label>
              <Input
                id="task-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          {/* Task rows */}
          <div className="grid gap-2">
            <Label className="text-xs uppercase tracking-wide text-muted-foreground">
              Tasks
            </Label>
            <div className="grid gap-2">
              {rows.map((row, i) => (
                <div
                  key={row.key}
                  className="grid gap-2 rounded-lg border bg-card/40 p-2.5 sm:grid-cols-[1fr_minmax(0,260px)_auto] sm:items-start"
                >
                  <Input
                    value={row.title}
                    onChange={(e) => updateRow(row.key, { title: e.target.value })}
                    placeholder={`Task ${i + 1} — e.g. Reconcile vendor invoices`}
                    autoFocus={i === 0}
                  />
                  <AssigneePicker
                    options={users}
                    value={row.assigneeIds}
                    onChange={(next) => updateRow(row.key, { assigneeIds: next })}
                    disabled={isPending}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                    onClick={() => removeRow(row.key)}
                    disabled={rows.length <= 1 || isPending}
                    aria-label="Remove task row"
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>
            <div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={addRow}
                disabled={isPending}
              >
                <Plus className="h-3.5 w-3.5" />
                Add another task
              </Button>
            </div>
          </div>

          <DialogFooter>
            <DialogClose asChild>
              <Button type="button" variant="ghost" disabled={isPending}>
                Cancel
              </Button>
            </DialogClose>
            <Button type="submit" disabled={isPending || validCount === 0}>
              {isPending
                ? "Creating…"
                : `Create ${validCount || ""} task${validCount === 1 ? "" : "s"}`.trim()}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
