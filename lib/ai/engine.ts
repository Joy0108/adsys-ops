import "server-only";
import { eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { aiEvents, approvals, dailyUpdates, inventoryAlerts } from "@/lib/db/schema";
import { resolveDepartmentId } from "@/lib/domain/lookups";
import { createPurchaseRequest } from "@/lib/domain/procurement";
import { createWorkItem } from "@/lib/domain/work-items";
import { writeAudit } from "@/lib/domain/audit";
import { getProvider, autoCommitThreshold } from "./provider";
import type { ExtractionFields, Intent } from "./types";

export type ProcessInput = {
  text: string;
  channel?: string;
  priorIntent?: Intent;
  slackTs?: string;
  userId?: string | null;
};

export type ProcessResult = {
  eventId: string;
  intent: Intent;
  confidence: number;
  summary: string;
  model: string;
  committed: boolean;
  targetTable: string | null;
  targetId: string | null;
};

/** Extract → record ai_event → auto-commit (≥ threshold) or leave as draft. */
export async function processMessage(input: ProcessInput): Promise<ProcessResult> {
  const provider = getProvider();
  const prior = input.priorIntent ?? "unknown";
  const result = await provider.extract(input.text, prior);
  const db = await getDb();

  const [event] = await db
    .insert(aiEvents)
    .values({
      slackTs: input.slackTs ?? undefined,
      channel: input.channel ?? undefined,
      rawText: input.text,
      intent: result.intent,
      confidence: result.confidence,
      draft: result.fields as any,
      summary: result.summary,
      modelUsed: result.model,
      status: "draft",
    })
    .returning();

  const threshold = autoCommitThreshold();
  let committed = false;
  let targetTable: string | null = null;
  let targetId: string | null = null;

  if (result.intent !== "unknown" && result.confidence >= threshold) {
    const target = await commitIntent(result.intent, result.fields, {
      channel: input.channel,
      slackTs: input.slackTs,
      userId: input.userId ?? null,
      summary: result.summary,
    });
    if (target) {
      committed = true;
      targetTable = target.table;
      targetId = target.id;
      await db
        .update(aiEvents)
        .set({ status: "auto_committed", targetTable, targetId })
        .where(eq(aiEvents.id, event.id));
    }
  }

  return {
    eventId: event.id,
    intent: result.intent,
    confidence: result.confidence,
    summary: result.summary,
    model: result.model,
    committed,
    targetTable,
    targetId,
  };
}

type CommitCtx = { channel?: string; slackTs?: string; userId?: string | null; summary?: string };

/** Create the appropriate domain record for an intent. Returns {table,id}. */
async function commitIntent(
  intent: Intent,
  f: ExtractionFields,
  ctx: CommitCtx,
): Promise<{ table: string; id: string } | null> {
  switch (intent) {
    case "purchase_request": {
      const departmentId = await resolveDepartmentId(f.department ?? null);
      const pr = await createPurchaseRequest(
        {
          itemText: f.item ?? "Unspecified item",
          qty: f.qty ?? null,
          unit: f.unit ?? null,
          purpose: f.purpose ?? null,
          departmentId,
          urgency: f.urgency ?? "normal",
          status: "requested",
          source: "slack",
          sourceRef: ctx.slackTs ?? null,
        },
        ctx.userId ?? null,
      );
      return { table: "purchase_requests", id: pr.id };
    }
    case "inventory_signal": {
      const db = await getDb();
      const [alert] = await db
        .insert(inventoryAlerts)
        .values({
          type: f.daysOfStock != null && f.daysOfStock <= 7 ? "stockout_risk" : "low_stock",
          severity: f.daysOfStock != null && f.daysOfStock <= 7 ? "high" : "medium",
          daysToStockout: f.daysOfStock ?? undefined,
          message: ctx.summary ?? "Inventory signal from Slack.",
          status: "open",
        })
        .returning();
      await writeAudit({ actorId: ctx.userId, action: "create", entityType: "inventory_alert", entityId: alert.id, after: alert });
      return { table: "inventory_alerts", id: alert.id };
    }
    case "approval": {
      const db = await getDb();
      const [a] = await db
        .insert(approvals)
        .values({
          entityType: "purchase_order",
          entityLabel: f.entityLabel ?? "Approval request",
          status: "pending",
          slaDue: new Date(Date.now() + 2 * 86_400_000),
          source: "slack",
        })
        .returning();
      await writeAudit({ actorId: ctx.userId, action: "create", entityType: "approval", entityId: a.id, after: a });
      return { table: "approvals", id: a.id };
    }
    case "daily_update": {
      const db = await getDb();
      const [du] = await db
        .insert(dailyUpdates)
        .values({
          userId: ctx.userId ?? undefined,
          slackTs: ctx.slackTs ?? undefined,
          rawText: "(from Slack)",
          summary: ctx.summary,
          extracted: f as any,
          status: "confirmed",
        })
        .returning();
      // turn blockers into blocked tasks + pending into todos (capped)
      const tasks = [
        ...(f.blockers ?? []).slice(0, 3).map((t) => ({ title: t, status: "blocked" })),
        ...(f.pending ?? []).slice(0, 3).map((t) => ({ title: t, status: "todo" })),
      ];
      for (const t of tasks) {
        await createWorkItem(
          { title: t.title, status: t.status, source: "slack", sourceRef: ctx.slackTs ?? null },
          ctx.userId ?? null,
        );
      }
      return { table: "daily_updates", id: du.id };
    }
    case "task": {
      const departmentId = await resolveDepartmentId(f.department ?? null);
      const wi = await createWorkItem(
        {
          title: f.title ?? "Untitled task",
          priority: f.priority ?? "medium",
          departmentId,
          dueDate: f.due ?? null,
          source: "slack",
          sourceRef: ctx.slackTs ?? null,
        },
        ctx.userId ?? null,
      );
      return { table: "work_items", id: wi.id };
    }
    default:
      return null;
  }
}

/** Confirm a draft event (human approved it). */
export async function confirmEvent(eventId: string, actorId?: string | null): Promise<ProcessResult | null> {
  const db = await getDb();
  const [event] = await db.select().from(aiEvents).where(eq(aiEvents.id, eventId));
  if (!event) return null;
  if (event.status === "auto_committed" || event.status === "confirmed") {
    return toResult(event, true);
  }
  const target = await commitIntent(event.intent as Intent, (event.draft ?? {}) as ExtractionFields, {
    channel: event.channel ?? undefined,
    slackTs: event.slackTs ?? undefined,
    userId: actorId ?? null,
    summary: event.summary ?? undefined,
  });
  await db
    .update(aiEvents)
    .set({ status: "confirmed", targetTable: target?.table, targetId: target?.id })
    .where(eq(aiEvents.id, eventId));
  return toResult({ ...event, targetTable: target?.table ?? null, targetId: target?.id ?? null }, !!target);
}

export async function rejectEvent(eventId: string) {
  const db = await getDb();
  await db.update(aiEvents).set({ status: "rejected" }).where(eq(aiEvents.id, eventId));
}

/** Undo an auto-committed event: delete the target record, mark undone. */
export async function undoEvent(eventId: string) {
  const db = await getDb();
  const [event] = await db.select().from(aiEvents).where(eq(aiEvents.id, eventId));
  if (!event?.targetTable || !event.targetId) {
    await db.update(aiEvents).set({ status: "undone" }).where(eq(aiEvents.id, eventId));
    return;
  }
  // safe allow-list of deletable target tables
  const allowed: Record<string, string> = {
    purchase_requests: "purchase_requests",
    inventory_alerts: "inventory_alerts",
    approvals: "approvals",
    work_items: "work_items",
    daily_updates: "daily_updates",
  };
  const tbl = allowed[event.targetTable];
  if (tbl) {
    const { sql } = await import("drizzle-orm");
    await db.execute(sql.raw(`DELETE FROM ${tbl} WHERE id = '${event.targetId}';`));
  }
  await db.update(aiEvents).set({ status: "undone" }).where(eq(aiEvents.id, eventId));
}

function toResult(event: any, committed: boolean): ProcessResult {
  return {
    eventId: event.id,
    intent: event.intent,
    confidence: event.confidence ?? 0,
    summary: event.summary ?? "",
    model: event.modelUsed ?? "rules",
    committed,
    targetTable: event.targetTable ?? null,
    targetId: event.targetId ?? null,
  };
}
