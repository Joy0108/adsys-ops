import "server-only";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { aiEvents, dailyUpdates, users } from "@/lib/db/schema";

export async function listAiEvents(limit = 50) {
  const db = await getDb();
  return db.select().from(aiEvents).orderBy(desc(aiEvents.createdAt)).limit(limit);
}

export async function listPendingAiEvents() {
  const db = await getDb();
  return db.select().from(aiEvents).where(eq(aiEvents.status, "draft")).orderBy(desc(aiEvents.createdAt));
}

export async function listDailyUpdates(limit = 30) {
  const db = await getDb();
  return db
    .select({
      id: dailyUpdates.id,
      rawText: dailyUpdates.rawText,
      summary: dailyUpdates.summary,
      status: dailyUpdates.status,
      createdAt: dailyUpdates.createdAt,
      userName: users.name,
    })
    .from(dailyUpdates)
    .leftJoin(users, eq(dailyUpdates.userId, users.id))
    .orderBy(desc(dailyUpdates.createdAt))
    .limit(limit);
}

export async function aiStats() {
  const db = await getDb();
  const events = await db.select().from(aiEvents);
  return {
    total: events.length,
    autoCommitted: events.filter((e) => e.status === "auto_committed").length,
    pending: events.filter((e) => e.status === "draft").length,
    confirmed: events.filter((e) => e.status === "confirmed").length,
  };
}
