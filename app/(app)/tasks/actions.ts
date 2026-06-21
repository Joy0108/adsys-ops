"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createWorkItem,
  updateWorkItem,
  deleteWorkItem,
  type CreateWorkItemInput,
} from "@/lib/domain/work-items";

export type CreateTaskInput = {
  title: string;
  notes?: string | null;
  ownerId?: string | null;
  departmentId?: string | null;
  priority?: string;
  status?: string;
  dueDate?: string | null;
};

/**
 * Create a new work item from the manual task dialog. Records the acting user
 * as creator, then revalidates the routes whose data depends on task state.
 */
export async function createTaskAction(input: CreateTaskInput) {
  const title = input.title?.trim();
  if (!title) {
    return { ok: false as const, error: "Title is required." };
  }

  const u = await getCurrentUser();
  const payload: CreateWorkItemInput = {
    title,
    notes: input.notes?.trim() || null,
    ownerId: input.ownerId || null,
    departmentId: input.departmentId || null,
    priority: input.priority || "medium",
    status: input.status || "todo",
    dueDate: input.dueDate || null,
    source: "manual",
  };

  const row = await createWorkItem(payload, u?.id);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { ok: true as const, row };
}

/** Move a task to a new status from the inline status select. */
export async function updateTaskStatusAction(id: string, status: string) {
  if (!id || !status) {
    return { ok: false as const, error: "Missing task or status." };
  }
  const u = await getCurrentUser();
  const row = await updateWorkItem(id, { status }, u?.id);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { ok: true as const, row };
}

/** Delete a task. */
export async function deleteTaskAction(id: string) {
  if (!id) {
    return { ok: false as const, error: "Missing task." };
  }
  const u = await getCurrentUser();
  await deleteWorkItem(id, u?.id);
  revalidatePath("/tasks");
  revalidatePath("/dashboard");
  return { ok: true as const };
}
