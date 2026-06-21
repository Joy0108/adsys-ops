// Pure label/variant maps shared by client + server. No imports from db/server.
import type { BadgeProps } from "@/components/ui/badge";

type Variant = NonNullable<BadgeProps["variant"]>;

export const WORK_STATUS: Record<string, { label: string; variant: Variant }> = {
  todo: { label: "To Do", variant: "muted" },
  in_progress: { label: "In Progress", variant: "info" },
  waiting: { label: "Waiting", variant: "warning" },
  delayed: { label: "Delayed", variant: "destructive" },
  blocked: { label: "Blocked", variant: "destructive" },
  done: { label: "Done", variant: "success" },
};

export const WORK_STATUS_ORDER = ["todo", "in_progress", "waiting", "delayed", "done"] as const;

export const PRIORITY: Record<string, { label: string; variant: Variant }> = {
  low: { label: "Low", variant: "muted" },
  medium: { label: "Medium", variant: "secondary" },
  high: { label: "High", variant: "warning" },
  urgent: { label: "Urgent", variant: "destructive" },
};

export const URGENCY: Record<string, { label: string; variant: Variant }> = {
  low: { label: "Low", variant: "muted" },
  normal: { label: "Normal", variant: "secondary" },
  high: { label: "High", variant: "warning" },
  critical: { label: "Critical", variant: "destructive" },
};

export const PR_STATUS: Record<string, { label: string; variant: Variant }> = {
  requested: { label: "Requested", variant: "muted" },
  in_review: { label: "In Review", variant: "info" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "destructive" },
  ordered: { label: "Ordered", variant: "info" },
};

export const PO_STATUS: Record<string, { label: string; variant: Variant }> = {
  draft: { label: "Draft", variant: "muted" },
  approved: { label: "Approved", variant: "info" },
  ordered: { label: "Ordered", variant: "info" },
  delivered: { label: "Delivered", variant: "success" },
  closed: { label: "Closed", variant: "secondary" },
  cancelled: { label: "Cancelled", variant: "destructive" },
};

export const APPROVAL_STATUS: Record<string, { label: string; variant: Variant }> = {
  pending: { label: "Pending", variant: "warning" },
  approved: { label: "Approved", variant: "success" },
  rejected: { label: "Rejected", variant: "destructive" },
  escalated: { label: "Escalated", variant: "destructive" },
};

export const ALERT_TYPE: Record<string, { label: string; variant: Variant }> = {
  low_stock: { label: "Low Stock", variant: "destructive" },
  stockout_risk: { label: "Stock-out Risk", variant: "warning" },
  expiry: { label: "Expiry", variant: "warning" },
};

export const EXPIRY_TIER: Record<string, { label: string; variant: Variant }> = {
  red: { label: "Expiring <90d", variant: "destructive" },
  amber: { label: "Expiring <1y", variant: "warning" },
  green: { label: "OK", variant: "success" },
  none: { label: "—", variant: "muted" },
};
