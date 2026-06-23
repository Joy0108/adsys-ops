import type { Resource } from "@/lib/auth/rbac";

// iconKey maps to a lucide icon in the client sidebar/command-palette.
export type NavItem = {
  label: string;
  href: string;
  iconKey: string;
  resource: Resource;
  description: string;
};

export const NAV_ITEMS: NavItem[] = [
  { label: "Dashboard", href: "/dashboard", iconKey: "dashboard", resource: "dashboard", description: "Executive overview" },
  { label: "Procurement", href: "/procurement", iconKey: "procurement", resource: "procurement", description: "Requests, orders, payments" },
  { label: "Approvals", href: "/approvals", iconKey: "approvals", resource: "approvals", description: "Order sign-offs" },
  { label: "Inventory", href: "/inventory", iconKey: "inventory", resource: "inventory", description: "Stock, alerts, expiry" },
  { label: "Vendors", href: "/vendors", iconKey: "vendors", resource: "vendors", description: "Vendor management & lead times" },
  { label: "Finance", href: "/finance", iconKey: "finance", resource: "finance", description: "Cashflow, expenses & reimbursements" },
  { label: "Grants", href: "/grants", iconKey: "grants", resource: "finance", description: "Grants & reimbursements" },
  { label: "Projects", href: "/projects", iconKey: "projects", resource: "projects", description: "Department-wise status" },
  { label: "Insights", href: "/insights", iconKey: "insights", resource: "insights", description: "Risks computed from your data" },
  { label: "Activity", href: "/activity", iconKey: "activity", resource: "activity", description: "Change log — who did what" },
  { label: "Settings", href: "/settings", iconKey: "settings", resource: "settings", description: "Team, roles, notifications" },
];
// NOTE: Tasks is temporarily hidden from nav (route/code retained at /tasks).
