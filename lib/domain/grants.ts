import "server-only";
import { cache } from "react";
import { desc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { cashEntries, grants } from "@/lib/db/schema";
import { writeAudit } from "./audit";

export type CreateGrantInput = {
  name: string;
  provider?: string | null;
  value: number;
  receivedDate?: string | null;
  reflectInBalance?: boolean;
  note?: string | null;
};

async function _listGrants() {
  const db = await getDb();
  const rows = await db.select().from(grants).orderBy(desc(grants.createdAt));
  return rows.map((r) => ({ ...r, valueNum: Number(r.value) }));
}
// Deduped per request: Grants page + grantStats() both call this.
export const listGrants = cache(_listGrants);

/** Add a grant. If reflectInBalance, also create a linked cash entry so it adds
 *  to the finance net balance (otherwise it lives only in the Grants tab). */
export async function createGrant(input: CreateGrantInput, actorId?: string | null) {
  const db = await getDb();
  let cashEntryId: string | undefined;
  if (input.reflectInBalance) {
    const [ce] = await db.insert(cashEntries).values({
      entryDate: input.receivedDate ?? new Date().toISOString().slice(0, 10),
      amount: String(input.value.toFixed(2)), kind: "grant",
      note: `Grant: ${input.name}${input.provider ? ` (${input.provider})` : ""}`,
      createdById: actorId ?? undefined,
    }).returning();
    cashEntryId = ce.id;
  }
  const [row] = await db.insert(grants).values({
    name: input.name, provider: input.provider ?? undefined, value: String(input.value.toFixed(2)),
    receivedDate: input.receivedDate ?? undefined, reflectInBalance: !!input.reflectInBalance,
    cashEntryId, note: input.note ?? undefined, createdById: actorId ?? undefined,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "grant", entityId: row.id, after: { name: row.name, value: row.value } });
  return row;
}

export async function deleteGrant(id: string, actorId?: string | null) {
  const db = await getDb();
  const [g] = await db.select().from(grants).where(eq(grants.id, id));
  await db.delete(grants).where(eq(grants.id, id));
  if (g?.cashEntryId) await db.delete(cashEntries).where(eq(cashEntries.id, g.cashEntryId));
  await writeAudit({ actorId, action: "delete", entityType: "grant", entityId: id });
}

export async function grantStats() {
  const all = await listGrants();
  const total = all.reduce((s, g) => s + g.valueNum, 0);
  const reflected = all.filter((g) => g.reflectInBalance).reduce((s, g) => s + g.valueNum, 0);
  const byProvider = new Map<string, number>();
  for (const g of all) byProvider.set(g.provider ?? "—", (byProvider.get(g.provider ?? "—") ?? 0) + g.valueNum);
  return {
    total, reflected, count: all.length,
    byProvider: Array.from(byProvider.entries()).map(([name, value]) => ({ name, value })).sort((a, b) => b.value - a.value),
  };
}
