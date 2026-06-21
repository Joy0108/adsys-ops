"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "@/lib/domain/departments";
import { can } from "@/lib/auth/rbac";

// Departments feed task/inventory/procurement/finance attribution, so changes
// ripple across the app — revalidate every surface that renders a dept name.
function revalidate() {
  revalidatePath("/settings");
  revalidatePath("/tasks");
  revalidatePath("/inventory");
  revalidatePath("/procurement");
  revalidatePath("/finance");
}

function normalizeColor(color?: string | null): string | null {
  const c = (color ?? "").trim();
  if (!c) return null;
  const hex = c.startsWith("#") ? c : `#${c}`;
  return /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.test(hex) ? hex : null;
}

export async function createDepartmentAction(input: {
  name: string;
  color?: string | null;
}) {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "create")) {
    return { ok: false as const, error: "You do not have permission to add departments." };
  }
  const name = input.name?.trim();
  if (!name) {
    return { ok: false as const, error: "Department name is required." };
  }

  try {
    const row = await createDepartment(
      { name, color: normalizeColor(input.color) },
      actor.id,
    );
    revalidate();
    return { ok: true as const, department: row };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error && /unique/i.test(err.message)
          ? "A department with that name already exists."
          : "Could not create department.",
    };
  }
}

export async function updateDepartmentAction(input: {
  id: string;
  name?: string;
  color?: string | null;
}) {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "edit")) {
    return { ok: false as const, error: "You do not have permission to edit departments." };
  }

  const patch: { name?: string; color?: string | null } = {};
  if (input.name !== undefined) {
    const name = input.name.trim();
    if (!name) return { ok: false as const, error: "Department name is required." };
    patch.name = name;
  }
  if (input.color !== undefined) {
    patch.color = normalizeColor(input.color);
  }

  try {
    const row = await updateDepartment(input.id, patch, actor.id);
    revalidate();
    return { ok: true as const, department: row };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error && /unique/i.test(err.message)
          ? "A department with that name already exists."
          : "Could not update department.",
    };
  }
}

export async function deleteDepartmentAction(input: { id: string }) {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "delete")) {
    return { ok: false as const, error: "You do not have permission to delete departments." };
  }

  try {
    await deleteDepartment(input.id, actor.id);
    revalidate();
    return { ok: true as const };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error && /foreign key|violates/i.test(err.message)
          ? "This department is still in use and cannot be deleted."
          : "Could not delete department.",
    };
  }
}
