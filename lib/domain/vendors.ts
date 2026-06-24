import "server-only";
import { cache } from "react";
import { asc, eq } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { vendors } from "@/lib/db/schema";
import { writeAudit } from "./audit";
import { listOrders } from "./procurement";
import { listAttachments } from "./attachments";
import { daysFromToday } from "@/lib/utils";
import { csvDate, csvNum, rowGetter } from "@/lib/csv";

export type CreateVendorInput = {
  name: string;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  defaultPaymentTerms?: string | null;
  leadTimeDays?: number | null;
  notes?: string | null;
  status?: string;
  onboardedOn?: string | null;
  certifications?: string | null;
  rating?: number | null;
};

export async function createVendor(input: CreateVendorInput, actorId?: string | null) {
  const db = await getDb();
  const [row] = await db.insert(vendors).values({
    name: input.name, contactPerson: input.contactPerson ?? undefined, phone: input.phone ?? undefined,
    email: input.email ?? undefined, city: input.city ?? undefined,
    defaultPaymentTerms: input.defaultPaymentTerms ?? undefined, leadTimeDays: input.leadTimeDays ?? undefined,
    notes: input.notes ?? undefined, status: input.status ?? "active",
    onboardedOn: input.onboardedOn ?? undefined, certifications: input.certifications ?? undefined,
    rating: input.rating ?? undefined,
  }).returning();
  await writeAudit({ actorId, action: "create", entityType: "vendor", entityId: row.id, after: row });
  return row;
}

export async function updateVendor(id: string, patch: Partial<CreateVendorInput>, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(vendors).where(eq(vendors.id, id));
  const set: Record<string, unknown> = {};
  for (const k of ["name", "contactPerson", "phone", "email", "city", "defaultPaymentTerms", "leadTimeDays", "notes", "status", "onboardedOn", "certifications", "rating"] as const) {
    if (patch[k] !== undefined) set[k] = patch[k] ?? null;
  }
  const [row] = await db.update(vendors).set(set as any).where(eq(vendors.id, id)).returning();
  await writeAudit({ actorId, action: "update", entityType: "vendor", entityId: id, before, after: row });
  return row;
}

function leadGap(poDate: string | null, deliveredOn: string | null): number | null {
  if (!poDate || !deliveredOn) return null;
  const a = new Date(poDate).getTime();
  const b = new Date(deliveredOn).getTime();
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.round((b - a) / 86_400_000);
}

export type VendorWithStats = Awaited<ReturnType<typeof vendorsWithStats>>[number];

async function _vendorsWithStats() {
  const db = await getDb();
  const [all, orders] = await Promise.all([
    db.select().from(vendors).orderBy(asc(vendors.name)),
    listOrders(),
  ]);
  return all.map((v) => {
    const mine = orders.filter((o) => o.vendorId === v.id);
    const delivered = mine.filter((o) => o.status === "delivered");
    const pending = mine.filter((o) => o.status === "ordered");
    const orderedValue = mine.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.total), 0);
    const paid = mine.reduce((s, o) => s + o.paid, 0);
    const outstanding = mine.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.remaining), 0);
    const gaps = delivered.map((o) => leadGap(o.poDate, o.deliveredOn)).filter((g): g is number => g != null);
    const avgLeadTime = gaps.length ? Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length) : null;
    return {
      id: v.id, name: v.name, city: v.city, status: v.status, rating: v.rating,
      contactPerson: v.contactPerson, phone: v.phone, email: v.email,
      defaultPaymentTerms: v.defaultPaymentTerms, onboardedOn: v.onboardedOn, certifications: v.certifications,
      ordersTotal: mine.length, delivered: delivered.length, pending: pending.length,
      orderedValue, paid, outstanding, avgLeadTime,
    };
  });
}
// Deduped per request: the Vendors page calls this directly AND via
// vendorOutstanding(), which previously recomputed the whole vendor+orders graph.
export const vendorsWithStats = cache(_vendorsWithStats);

export async function vendorOutstanding() {
  return (await vendorsWithStats())
    .filter((v) => v.outstanding > 0)
    .sort((a, b) => b.outstanding - a.outstanding)
    .map((v) => ({ id: v.id, name: v.name, outstanding: v.outstanding, pending: v.pending }));
}

export const VENDOR_IMPORT_HEADERS = [
  "Name", "Contact person", "Phone", "Email", "City", "Payment terms", "Lead time days", "Status", "Rating", "Onboarded on", "Certifications", "Notes",
];

/** Bulk-import vendors from parsed CSV rows. Skips blank names and duplicates. */
export async function importVendors(rows: Record<string, string>[], actorId?: string | null) {
  const db = await getDb();
  const existing = await db.select({ name: vendors.name }).from(vendors);
  const seen = new Set(existing.map((v) => v.name.toLowerCase()));
  let created = 0, skipped = 0;
  const errors: string[] = [];
  for (let i = 0; i < rows.length; i++) {
    const g = rowGetter(rows[i]);
    const name = g("name", "vendor", "vendor name");
    if (!name) { skipped++; continue; }
    if (seen.has(name.toLowerCase())) { skipped++; continue; }
    try {
      await createVendor({
        name,
        contactPerson: g("contact person", "contact", "contactperson") || null,
        phone: g("phone") || null,
        email: g("email") || null,
        city: g("city") || null,
        defaultPaymentTerms: g("payment terms", "default payment terms") || null,
        leadTimeDays: csvNum(g("lead time days", "lead time", "leadtime")),
        notes: g("notes") || null,
        status: g("status") || undefined,
        onboardedOn: csvDate(g("onboarded on", "onboarded")),
        certifications: g("certifications") || null,
        rating: csvNum(g("rating")),
      }, actorId);
      seen.add(name.toLowerCase());
      created++;
    } catch (e) {
      errors.push(`Row ${i + 2}: ${(e as Error).message}`);
    }
  }
  return { created, skipped, errors: errors.slice(0, 25) };
}

export async function getVendorDetail(id: string) {
  const db = await getDb();
  const [vendor] = await db.select().from(vendors).where(eq(vendors.id, id));
  if (!vendor) return null;
  const orders = (await listOrders({ vendorId: id })).map((o) => ({
    ...o, leadGapDays: leadGap(o.poDate, o.deliveredOn),
  }));
  const attachments = await listAttachments("vendor", id);
  const paid = orders.reduce((s, o) => s + o.paid, 0);
  const outstanding = orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.remaining), 0);
  const orderedValue = orders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.total), 0);
  const leadTimeSeries = orders
    .filter((o) => o.leadGapDays != null)
    .sort((a, b) => (a.poDate ?? "").localeCompare(b.poDate ?? ""))
    .map((o) => ({ poDate: o.poDate, gapDays: o.leadGapDays as number, poId: o.poId }));
  const avgLeadTime = leadTimeSeries.length
    ? Math.round(leadTimeSeries.reduce((s, x) => s + x.gapDays, 0) / leadTimeSeries.length)
    : null;
  return { vendor, orders, attachments, paid, outstanding, orderedValue, leadTimeSeries, avgLeadTime };
}
