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
  { label: "Tasks", href: "/tasks", iconKey: "tasks", resource: "tasks", description: "Work items & boards" },
  { label: "Procurement", href: "/procurement", iconKey: "procurement", resource: "procurement", description: "Requests, POs, vendors" },
  { label: "Inventory", href: "/inventory", iconKey: "inventory", resource: "inventory", description: "Stock, alerts, expiry" },
  { label: "Approvals", href: "/approvals", iconKey: "approvals", resource: "approvals", description: "Pending sign-offs & SLAs" },
  { label: "Insights", href: "/insights", iconKey: "insights", resource: "insights", description: "AI risks & the Slack inbox" },
  { label: "Settings", href: "/settings", iconKey: "settings", resource: "settings", description: "Team, roles, integrations" },
];
