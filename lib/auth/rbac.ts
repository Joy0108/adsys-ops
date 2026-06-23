// Role-based access control. Mirrors PLAN.md §10.
// In dev mode the user is chosen via the switcher; in production it comes from
// Supabase Auth. The capability checks are identical either way.

export type Role =
  | "admin"
  | "manager"
  | "procurement"
  | "inventory"
  | "finance"
  | "member";

export type Resource =
  | "tasks"
  | "procurement"
  | "inventory"
  | "vendors"
  | "finance"
  | "projects"
  | "approvals"
  | "activity"
  | "dashboard"
  | "insights"
  | "settings";

export type Action = "view" | "create" | "edit" | "delete" | "approve";

// "resource:action" grants, "resource:*" = all actions on resource.
const ROLE_PERMS: Record<Role, string[]> = {
  admin: ["*"],
  manager: [
    "tasks:*", "procurement:view", "procurement:create", "procurement:edit",
    "inventory:view", "vendors:view", "vendors:create", "vendors:edit",
    "finance:view", "projects:view", "approvals:view", "approvals:approve", "activity:view",
    "dashboard:view", "insights:view",
  ],
  procurement: [
    "tasks:view", "tasks:create", "procurement:*", "inventory:view",
    "inventory:edit", "vendors:*", "finance:view", "projects:view", "approvals:view",
    "activity:view", "dashboard:view", "insights:view",
  ],
  inventory: [
    "tasks:view", "tasks:create", "inventory:*", "procurement:view",
    "procurement:create", "vendors:view", "projects:view", "approvals:view", "activity:view",
    "dashboard:view", "insights:view",
  ],
  finance: [
    "tasks:view", "procurement:view", "inventory:view", "vendors:view",
    "finance:*", "projects:view", "approvals:view", "approvals:approve", "activity:view",
    "dashboard:view", "insights:view",
  ],
  member: [
    "tasks:view", "tasks:create", "tasks:edit", "inventory:view",
    "procurement:create", "vendors:view", "projects:view", "approvals:view", "activity:view",
    "dashboard:view", "insights:view",
  ],
};

export function can(role: Role, resource: Resource, action: Action): boolean {
  const perms = ROLE_PERMS[role] ?? [];
  return (
    perms.includes("*") ||
    perms.includes(`${resource}:*`) ||
    perms.includes(`${resource}:${action}`)
  );
}

export function canViewResource(role: Role, resource: Resource): boolean {
  return can(role, resource, "view");
}

export const ROLE_LABELS: Record<Role, string> = {
  admin: "Admin",
  manager: "Manager / Ops",
  procurement: "Procurement",
  inventory: "Lab / Inventory",
  finance: "Finance",
  member: "Member",
};
