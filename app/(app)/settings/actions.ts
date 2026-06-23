"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth/session";
import {
  createDepartment,
  updateDepartment,
  deleteDepartment,
} from "@/lib/domain/departments";
import {
  setCanApprove,
  setUserRole,
  setUserDepartment,
  setUserActive,
  addTeammate,
} from "@/lib/domain/users";
import { isAllowedEmail } from "@/lib/auth/config";
import {
  addRecipient,
  removeRecipient,
  toggleRecipient,
} from "@/lib/domain/notifications";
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

// ------------------------------------------------------------- approval access
// Granting approval access changes who sees the Approvals tab in the sidebar,
// so we revalidate the root layout as well as the settings page.
export async function setApproverAction(userId: string, canApprove: boolean) {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "edit")) {
    return { ok: false as const, error: "You do not have permission to manage approval access." };
  }
  if (!userId) {
    return { ok: false as const, error: "Missing user." };
  }

  try {
    await setCanApprove(userId, canApprove, actor.id);
    revalidatePath("/settings");
    revalidatePath("/", "layout");
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "Could not update approval access." };
  }
}

// ------------------------------------------------------------- team management
const ROLES = ["admin", "manager", "procurement", "inventory", "finance", "member"];

async function requireAdmin() {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "edit")) return null;
  return actor;
}

export async function setUserRoleAction(userId: string, role: string) {
  const actor = await requireAdmin();
  if (!actor) return { ok: false as const, error: "Not allowed." };
  if (!ROLES.includes(role)) return { ok: false as const, error: "Invalid role." };
  await setUserRole(userId, role, actor.id);
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function setUserDepartmentAction(userId: string, departmentId: string | null) {
  const actor = await requireAdmin();
  if (!actor) return { ok: false as const, error: "Not allowed." };
  await setUserDepartment(userId, departmentId, actor.id);
  revalidatePath("/settings");
  revalidatePath("/", "layout");
  return { ok: true as const };
}

export async function setUserActiveAction(userId: string, active: boolean) {
  const actor = await requireAdmin();
  if (!actor) return { ok: false as const, error: "Not allowed." };
  await setUserActive(userId, active, actor.id);
  revalidatePath("/settings");
  return { ok: true as const };
}

export async function addTeammateAction(input: {
  email: string;
  name?: string | null;
  role?: string;
  departmentId?: string | null;
}) {
  const actor = await requireAdmin();
  if (!actor) return { ok: false as const, error: "Not allowed." };
  const email = (input.email ?? "").trim().toLowerCase();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return { ok: false as const, error: "Enter a valid email address." };
  }
  if (!isAllowedEmail(email)) {
    return { ok: false as const, error: "That email is outside the allowed sign-in domain." };
  }
  if (input.role && !ROLES.includes(input.role)) {
    return { ok: false as const, error: "Invalid role." };
  }
  try {
    const row = await addTeammate(
      { email, name: input.name ?? null, role: input.role ?? "member", departmentId: input.departmentId ?? null },
      actor.id,
    );
    revalidatePath("/settings");
    return { ok: true as const, user: row };
  } catch {
    return { ok: false as const, error: "Could not add teammate." };
  }
}

// --------------------------------------------------------- email notifications
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function addRecipientAction(email: string, label?: string | null) {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "edit")) {
    return { ok: false as const, error: "You do not have permission to manage recipients." };
  }
  const clean = (email ?? "").trim().toLowerCase();
  if (!clean || !EMAIL_RE.test(clean)) {
    return { ok: false as const, error: "Enter a valid email address." };
  }
  const cleanLabel = (label ?? "").trim() || null;

  try {
    const row = await addRecipient(clean, cleanLabel, actor.id);
    revalidatePath("/settings");
    return { ok: true as const, recipient: row };
  } catch (err) {
    return {
      ok: false as const,
      error:
        err instanceof Error && /unique/i.test(err.message)
          ? "That email is already a recipient."
          : "Could not add recipient.",
    };
  }
}

export async function removeRecipientAction(id: string) {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "edit")) {
    return { ok: false as const, error: "You do not have permission to manage recipients." };
  }
  if (!id) return { ok: false as const, error: "Missing recipient." };

  try {
    await removeRecipient(id, actor.id);
    revalidatePath("/settings");
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "Could not remove recipient." };
  }
}

export async function toggleRecipientAction(id: string, active: boolean) {
  const actor = await getCurrentUser();
  if (!actor || !can(actor.role, "settings", "edit")) {
    return { ok: false as const, error: "You do not have permission to manage recipients." };
  }
  if (!id) return { ok: false as const, error: "Missing recipient." };

  try {
    await toggleRecipient(id, active, actor.id);
    revalidatePath("/settings");
    return { ok: true as const };
  } catch {
    return { ok: false as const, error: "Could not update recipient." };
  }
}
