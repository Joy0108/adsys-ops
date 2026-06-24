import "server-only";
import { and, desc, eq, gte, inArray, lt } from "drizzle-orm";
import { getDb } from "@/lib/db";
import {
  inventoryItems, notificationLog, notificationRecipients, purchaseOrders, purchaseRequests,
} from "@/lib/db/schema";
import { sendMail } from "@/lib/email";
import { writeAudit } from "./audit";

const REQUEST_DELAY_DAYS = Number(process.env.NOTIFY_REQUEST_DELAY_DAYS ?? 3);
const DRAFT_STALE_DAYS = Number(process.env.NOTIFY_DRAFT_STALE_DAYS ?? 2);
const DEDUPE_HOURS = 20;

// ---------------------------------------------------------------- recipients
export async function listRecipients() {
  const db = await getDb();
  return db.select().from(notificationRecipients).orderBy(desc(notificationRecipients.createdAt));
}

export async function addRecipient(email: string, label?: string | null, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(notificationRecipients).values({ email: email.trim().toLowerCase(), label: label ?? undefined }).returning();
  await writeAudit({ actorId, action: "create", entityType: "notification_recipient", entityId: row.id, after: row });
  return row;
}

export async function removeRecipient(id: string, actorId?: string | null) {
  const db = await getDb();
  await db.delete(notificationRecipients).where(eq(notificationRecipients.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "notification_recipient", entityId: id });
}

export async function toggleRecipient(id: string, active: boolean, actorId?: string | null) {
  const db = await getDb();
  await db.update(notificationRecipients).set({ active }).where(eq(notificationRecipients.id, id));
  await writeAudit({ actorId, action: "update", entityType: "notification_recipient", entityId: id, after: { active } });
}

async function activeRecipientEmails(): Promise<string[]> {
  const db = await getDb();
  const rows = await db.select().from(notificationRecipients).where(eq(notificationRecipients.active, true));
  return rows.map((r) => r.email);
}

// ---------------------------------------------------------------- conditions
type Candidate = { type: string; id: string; key: string; line: string };

function daysAgo(d: Date | string): number {
  return Math.floor((Date.now() - new Date(d).getTime()) / 86_400_000);
}

export async function computeConditions() {
  const db = await getDb();
  const reqCutoff = new Date(Date.now() - REQUEST_DELAY_DAYS * 86_400_000);
  const draftCutoff = new Date(Date.now() - DRAFT_STALE_DAYS * 86_400_000);

  const delayedRequests = await db
    .select()
    .from(purchaseRequests)
    .where(and(inArray(purchaseRequests.status, ["requested", "in_review"] as any), lt(purchaseRequests.createdAt, reqCutoff)));

  const staleDrafts = await db
    .select()
    .from(purchaseOrders)
    .where(and(eq(purchaseOrders.status, "draft"), lt(purchaseOrders.createdAt, draftCutoff)));

  const allInv = await db.select().from(inventoryItems);
  const reorderItems = allInv.filter((i) => i.reorderLevel != null && i.onHand <= i.reorderLevel);

  return { delayedRequests, staleDrafts, reorderItems };
}

function toCandidates(c: Awaited<ReturnType<typeof computeConditions>>): Candidate[] {
  const out: Candidate[] = [];
  for (const r of c.delayedRequests) {
    out.push({ type: "request_delayed", id: r.id, key: `request_delayed:${r.id}`, line: `Purchase request "${r.itemText}" still ${r.status} after ${daysAgo(r.createdAt)} days.` });
  }
  for (const o of c.staleDrafts) {
    out.push({ type: "order_not_ordered", id: o.id, key: `order_not_ordered:${o.id}`, line: `Order ${o.poId ?? "(no PO id)"} has been in draft for ${daysAgo(o.createdAt)} days — not yet converted to ordered.` });
  }
  for (const it of c.reorderItems) {
    out.push({ type: "reorder_point", id: it.id, key: `reorder_point:${it.id}`, line: `${it.name} reached its reorder point (${it.onHand} on hand, reorder at ${it.reorderLevel}).` });
  }
  return out;
}

/** Send a set of candidate notifications, skipping any sent within DEDUPE_HOURS. */
async function dispatch(candidates: Candidate[]) {
  if (candidates.length === 0) return { checked: 0, fresh: 0, delivered: false };
  const db = await getDb();
  const since = new Date(Date.now() - DEDUPE_HOURS * 3_600_000);
  const recent = await db.select().from(notificationLog).where(gte(notificationLog.sentAt, since));
  const recentKeys = new Set(recent.map((r) => r.dedupeKey));
  const fresh = candidates.filter((c) => !recentKeys.has(c.key));
  if (fresh.length === 0) return { checked: candidates.length, fresh: 0, delivered: false };

  const recipients = await activeRecipientEmails();
  const groups: Record<string, string[]> = {};
  for (const c of fresh) (groups[c.type] ??= []).push(c.line);
  const titles: Record<string, string> = {
    request_delayed: "Delayed purchase requests",
    order_not_ordered: "Orders not yet ordered",
    reorder_point: "Items at reorder point",
  };
  const html =
    `<h2>Adsys Ops — items needing attention</h2>` +
    Object.entries(groups)
      .map(([t, lines]) => `<h3>${titles[t] ?? t}</h3><ul>${lines.map((l) => `<li>${l}</li>`).join("")}</ul>`)
      .join("");
  const subject = `Adsys Ops: ${fresh.length} item(s) need attention`;
  const res = await sendMail(recipients, subject, html);

  // One bulk insert instead of one round-trip per logged notification.
  await db.insert(notificationLog).values(
    fresh.map((c) => ({
      type: c.type, entityId: c.id, dedupeKey: c.key, subject,
      recipients: recipients.join(", "), delivered: res.sent,
    })),
  );
  return { checked: candidates.length, fresh: fresh.length, delivered: res.sent, recipients: recipients.length };
}

/** Cron entry point: evaluate all conditions and email a digest of new issues. */
export async function checkAndNotify() {
  const conditions = await computeConditions();
  return dispatch(toCandidates(conditions));
}

/** Event-driven: an item just crossed its reorder point (called from withdrawals). */
export async function notifyReorder(item: { id: string; name: string; onHand: number; reorderLevel: number | null }) {
  if (item.reorderLevel == null || item.onHand > item.reorderLevel) return;
  await dispatch([{ type: "reorder_point", id: item.id, key: `reorder_point:${item.id}`, line: `${item.name} reached its reorder point (${item.onHand} on hand, reorder at ${item.reorderLevel}).` }]);
}

export async function recentNotifications(limit = 20) {
  const db = await getDb();
  return db.select().from(notificationLog).orderBy(desc(notificationLog.sentAt)).limit(limit);
}
