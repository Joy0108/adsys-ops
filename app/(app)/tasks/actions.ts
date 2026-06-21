"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createWorkItemsBulk,
  updateWorkItem,
  deleteWorkItem,
  type CreateWorkItemInput,
} from "@/lib/domain/work-items";

function revalidateTaskRoutes() {
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  revalidatePath("/insights");
}

export type BulkTaskShared = {
  departmentId?: string | null;
  priority?: string;
  status?: string;
  dueDate?: string | null;
};

export type BulkTaskRow = {
  title: string;
  notes?: string | null;
  assigneeIds?: string[];
};

/**
 * Create one or more tasks at once. Shared fields (department, priority,
 * status, due date) are merged into every row; each row carries its own title
 * and set of assignees. At least one non-empty title is required.
 */
export async function createTasksBulkAction({
  shared,
  rows,
}: {
  shared: BulkTaskShared;
  rows: BulkTaskRow[];
}) {
  const cleanRows = (rows ?? []).filter((r) => r.title?.trim());
  if (cleanRows.length === 0) {
    return { ok: false as const, error: "Add at least one task with a title." };
  }

  const items: CreateWorkItemInput[] = cleanRows.map((r) => ({
    title: r.title.trim(),
    notes: r.notes?.trim() || null,
    assigneeIds: (r.assigneeIds ?? []).filter(Boolean),
    departmentId: shared.departmentId || null,
    priority: shared.priority || "medium",
    status: shared.status || "todo",
    dueDate: shared.dueDate || null,
    source: "manual",
  }));

  const u = await getCurrentUser();
  const created = await createWorkItemsBulk(items, u?.id);
  revalidateTaskRoutes();
  return { ok: true as const, count: created.length };
}

/** Move a task to a new status from the inline status select. */
export async function updateTaskStatusAction(id: string, status: string) {
  if (!id || !status) {
    return { ok: false as const, error: "Missing task or status." };
  }
  const u = await getCurrentUser();
  const row = await updateWorkItem(id, { status }, u?.id);
  revalidateTaskRoutes();
  return { ok: true as const, row };
}

/** Generic task update — supports title, notes, assigneeIds, priority, etc. */
export async function updateTaskAction(
  id: string,
  patch: Partial<CreateWorkItemInput>,
) {
  if (!id) {
    return { ok: false as const, error: "Missing task." };
  }
  const u = await getCurrentUser();
  const row = await updateWorkItem(id, patch, u?.id);
  revalidateTaskRoutes();
  return { ok: true as const, row };
}

/** Delete a task. */
export async function deleteTaskAction(id: string) {
  if (!id) {
    return { ok: false as const, error: "Missing task." };
  }
  const u = await getCurrentUser();
  await deleteWorkItem(id, u?.id);
  revalidateTaskRoutes();
  return { ok: true as const };
}
