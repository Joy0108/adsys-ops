"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus, Pencil, Trash2, Check, X, Building2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { EmptyState } from "@/components/shared/empty-state";
import {
  createDepartmentAction,
  updateDepartmentAction,
  deleteDepartmentAction,
} from "@/app/(app)/settings/actions";

export type DepartmentRow = {
  id: string;
  name: string;
  color: string | null;
};

const DEFAULT_DOT = "var(--muted-foreground)";

// A small curated palette so colors stay tasteful and consistent.
const SWATCHES = [
  "#6366f1",
  "#0ea5e9",
  "#10b981",
  "#f59e0b",
  "#ef4444",
  "#ec4899",
  "#8b5cf6",
  "#14b8a6",
];

function ColorDot({ color, className }: { color: string | null; className?: string }) {
  return (
    <span
      className={cn("h-2.5 w-2.5 shrink-0 rounded-full ring-1 ring-inset ring-black/10", className)}
      style={{ backgroundColor: color ?? DEFAULT_DOT }}
    />
  );
}

function isValidHex(v: string): boolean {
  const t = v.trim();
  if (!t) return true; // empty == "no color", allowed
  const hex = t.startsWith("#") ? t : `#${t}`;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex);
}

function ColorField({
  value,
  onChange,
  idPrefix,
}: {
  value: string;
  onChange: (v: string) => void;
  idPrefix: string;
}) {
  const valid = isValidHex(value);
  const preview = valid && value.trim() ? value.trim() : null;
  return (
    <div className="grid gap-1.5">
      <Label htmlFor={`${idPrefix}-color`}>Color (optional)</Label>
      <div className="flex items-center gap-2">
        <ColorDot color={preview} className="h-4 w-4" />
        <Input
          id={`${idPrefix}-color`}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          placeholder="#6366f1"
          className={cn("font-mono", !valid && "border-destructive")}
          spellCheck={false}
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {SWATCHES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => onChange(s)}
            aria-label={`Use ${s}`}
            className={cn(
              "h-5 w-5 rounded-full ring-1 ring-inset ring-black/10 transition-transform hover:scale-110",
              value.trim().toLowerCase() === s.toLowerCase() && "ring-2 ring-ring",
            )}
            style={{ backgroundColor: s }}
          />
        ))}
      </div>
      {!valid && (
        <p className="text-xs text-destructive">Enter a valid hex like #6366f1.</p>
      )}
    </div>
  );
}

export function DepartmentsManager({ departments }: { departments: DepartmentRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  // Add form
  const [addOpen, setAddOpen] = React.useState(false);
  const [newName, setNewName] = React.useState("");
  const [newColor, setNewColor] = React.useState("");

  // Inline edit
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editColor, setEditColor] = React.useState("");

  // Delete confirm
  const [pendingDelete, setPendingDelete] = React.useState<DepartmentRow | null>(null);

  function resetAdd() {
    setNewName("");
    setNewColor("");
    setAddOpen(false);
  }

  function onAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) {
      toast.error("Department name is required.");
      return;
    }
    if (!isValidHex(newColor)) {
      toast.error("Enter a valid hex color, or leave it blank.");
      return;
    }
    startTransition(async () => {
      const res = await createDepartmentAction({
        name: newName,
        color: newColor.trim() || null,
      });
      if (res.ok) {
        toast.success("Department added.");
        resetAdd();
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not add department.");
      }
    });
  }

  function startEdit(d: DepartmentRow) {
    setEditingId(d.id);
    setEditName(d.name);
    setEditColor(d.color ?? "");
  }

  function cancelEdit() {
    setEditingId(null);
    setEditName("");
    setEditColor("");
  }

  function saveEdit(id: string) {
    if (!editName.trim()) {
      toast.error("Department name is required.");
      return;
    }
    if (!isValidHex(editColor)) {
      toast.error("Enter a valid hex color, or leave it blank.");
      return;
    }
    startTransition(async () => {
      const res = await updateDepartmentAction({
        id,
        name: editName,
        color: editColor.trim() || null,
      });
      if (res.ok) {
        toast.success("Department updated.");
        cancelEdit();
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not update department.");
      }
    });
  }

  function confirmDelete() {
    if (!pendingDelete) return;
    const target = pendingDelete;
    startTransition(async () => {
      const res = await deleteDepartmentAction({ id: target.id });
      if (res.ok) {
        toast.success(`Deleted “${target.name}”.`);
        setPendingDelete(null);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not delete department.");
      }
    });
  }

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <p className="text-xs text-muted-foreground">
          {departments.length}{" "}
          {departments.length === 1 ? "department" : "departments"} drive task,
          procurement, inventory and finance attribution.
        </p>
        <Button size="sm" onClick={() => setAddOpen(true)}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add department
        </Button>
      </div>

      {departments.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No departments yet"
          description="Add your first department to start attributing work, orders and stock to a team."
          action={
            <Button size="sm" onClick={() => setAddOpen(true)}>
              <Plus className="mr-1.5 h-4 w-4" />
              Add department
            </Button>
          }
        />
      ) : (
        <ul className="divide-y rounded-xl border">
          {departments.map((d) => {
            const isEditing = editingId === d.id;
            return (
              <li key={d.id} className="flex items-center gap-3 px-4 py-2.5">
                {isEditing ? (
                  <>
                    <div className="flex flex-1 flex-col gap-2 sm:flex-row sm:items-center">
                      <Input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Department name"
                        className="h-8 sm:max-w-xs"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === "Enter") saveEdit(d.id);
                          if (e.key === "Escape") cancelEdit();
                        }}
                      />
                      <div className="flex items-center gap-2">
                        <ColorDot
                          color={
                            isValidHex(editColor) && editColor.trim()
                              ? editColor.trim()
                              : null
                          }
                          className="h-4 w-4"
                        />
                        <Input
                          value={editColor}
                          onChange={(e) => setEditColor(e.target.value)}
                          placeholder="#6366f1"
                          className={cn(
                            "h-8 w-28 font-mono text-xs",
                            !isValidHex(editColor) && "border-destructive",
                          )}
                          spellCheck={false}
                        />
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-success"
                        onClick={() => saveEdit(d.id)}
                        disabled={pending}
                        aria-label="Save"
                      >
                        <Check className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8"
                        onClick={cancelEdit}
                        disabled={pending}
                        aria-label="Cancel"
                      >
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="flex min-w-0 flex-1 items-center gap-3">
                      <ColorDot color={d.color} />
                      <span className="truncate text-sm font-medium">{d.name}</span>
                      {d.color && (
                        <span className="hidden font-mono text-[11px] text-muted-foreground sm:inline">
                          {d.color}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground"
                        onClick={() => startEdit(d)}
                        disabled={pending}
                        aria-label={`Edit ${d.name}`}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-muted-foreground hover:text-destructive"
                        onClick={() => setPendingDelete(d)}
                        disabled={pending}
                        aria-label={`Delete ${d.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {/* Add dialog */}
      <Dialog
        open={addOpen}
        onOpenChange={(v) => {
          if (!v) resetAdd();
          else setAddOpen(true);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>New department</DialogTitle>
            <DialogDescription>
              Departments group work, orders and stock by team.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={onAdd} className="grid gap-4 py-1">
            <div className="grid gap-1.5">
              <Label htmlFor="dept-name">Name</Label>
              <Input
                id="dept-name"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. Lab Operations"
                autoFocus
              />
            </div>
            <ColorField value={newColor} onChange={setNewColor} idPrefix="dept-new" />
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                onClick={resetAdd}
                disabled={pending}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={pending}>
                {pending ? "Adding…" : "Add department"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog
        open={!!pendingDelete}
        onOpenChange={(v) => {
          if (!v) setPendingDelete(null);
        }}
      >
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Delete department?</DialogTitle>
            <DialogDescription>
              {pendingDelete ? (
                <>
                  This permanently removes{" "}
                  <span className="font-medium text-foreground">
                    {pendingDelete.name}
                  </span>
                  . Records still referencing it will keep their values but show
                  no department.
                </>
              ) : null}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setPendingDelete(null)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={confirmDelete}
              disabled={pending}
            >
              {pending ? "Deleting…" : "Delete"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
