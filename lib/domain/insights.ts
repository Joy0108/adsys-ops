import "server-only";
import { listWorkItems } from "./work-items";
import { listPurchaseRequests, listOrders } from "./procurement";
import { listInventory } from "./inventory";

// Plain-code operational insights — no external AI. Each function is a small
// deterministic rule over the live data.

export type InsightItem = {
  id: string;
  title: string;
  detail: string;
  meta?: string;
  href: string;
};

export type InsightGroup = {
  key: "overdue" | "low_stock" | "expiring" | "requests" | "stalled_orders";
  title: string;
  severity: "high" | "medium" | "low";
  description: string;
  items: InsightItem[];
};

export async function computeInsights(): Promise<InsightGroup[]> {
  const [tasks, prs, inv, orders] = await Promise.all([
    listWorkItems(),
    listPurchaseRequests(),
    listInventory(),
    listOrders(),
  ]);

  // 1) Overdue tasks
  const overdue = tasks
    .filter((t) => t.delayDays != null && t.delayDays > 0)
    .sort((a, b) => (b.delayDays ?? 0) - (a.delayDays ?? 0))
    .map((t) => ({
      id: t.id,
      title: t.title,
      detail: `${t.departmentName ?? "—"} · ${t.assignees.map((a) => a.name).join(", ") || t.ownerText || "Unassigned"}`,
      meta: `+${t.delayDays}d overdue`,
      href: "/tasks?status=delayed",
    }));

  // 2) Low / at-reorder stock
  const low = inv
    .filter((i) => i.isLow)
    .sort((a, b) => a.onHand - b.onHand)
    .map((i) => ({
      id: i.id,
      title: i.name,
      detail: `${i.location ?? "—"} · ${i.category ?? "—"}`,
      meta: `${i.onHand} on hand (reorder ${i.reorderLevel})`,
      href: "/inventory?tab=alerts",
    }));

  // 3) Expiring soon (red/amber)
  const expiring = inv
    .filter((i) => i.expiry === "red" || i.expiry === "amber")
    .map((i) => ({
      id: i.id,
      title: i.name,
      detail: `${i.location ?? "—"} · expires ${i.expiryDate}`,
      meta: i.expiry === "red" ? "<90 days" : "<1 year",
      href: "/inventory",
    }));

  // 4) Purchase requests awaiting review
  const awaiting = prs
    .filter((p) => p.status === "requested" || p.status === "in_review")
    .map((p) => ({
      id: p.id,
      title: p.itemText,
      detail: `${p.departmentName ?? "—"} · ${p.requestedByName ?? "—"}`,
      meta: p.status === "in_review" ? "in review" : "requested",
      href: "/procurement?tab=requests",
    }));

  // 5) Orders placed but not delivered past their expected date
  const today = new Date().toISOString().slice(0, 10);
  const stalled = orders
    .filter((o) => o.status === "ordered" && o.expDelivery && o.expDelivery < today)
    .map((o) => ({
      id: o.id,
      title: o.poId ? `Order ${o.poId}` : `Order to ${o.vendorName ?? "vendor"}`,
      detail: `${o.vendorName ?? "—"} · ${o.itemCount} item(s)`,
      meta: `due ${o.expDelivery}`,
      href: "/procurement?tab=orders",
    }));

  return [
    { key: "overdue", title: "Overdue tasks", severity: "high", description: "Past their due date and not done", items: overdue },
    { key: "low_stock", title: "Stock running low", severity: "high", description: "At or below reorder level", items: low },
    { key: "stalled_orders", title: "Orders overdue for delivery", severity: "medium", description: "Ordered but past expected delivery", items: stalled },
    { key: "requests", title: "Requests awaiting review", severity: "medium", description: "Purchase requests not yet actioned", items: awaiting },
    { key: "expiring", title: "Expiring soon", severity: "low", description: "Items nearing expiry", items: expiring },
  ];
}
