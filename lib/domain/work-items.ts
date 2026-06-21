import "server-only";
import { and, desc, eq, ilike, inArray, or } from "drizzle-orm";
import { getDb } from "@/lib/db";
import { departments, users, workItems, workItemAssignees } from "@/lib/db/schema";
import { daysFromToday } from "@/lib/utils";
import { writeAudit } from "./audit";

export type Assignee = { id: string; name: string };

export type WorkItemView = {
  id: string;
  title: string;
  notes: string | null;
  ownerId: string | null;
  ownerText: string | null;
  ownerName: string | null;
  departmentId: string | null;
  departmentName: string | null;
  departmentColor: string | null;
  priority: string;
  status: string;
  dueDate: string | null;
  delayDays: number | null;
  source: string;
  createdAt: Date;
  assignees: Assignee[];
};

function decorate(row: any): Omit<WorkItemView, "assignees"> {
  const overdue =
    row.status !== "done" && row.dueDate ? (daysFromToday(row.dueDate) ?? 0) : 0;
  return { ...row, delayDays: overdue > 0 ? overdue : null };
}

async function attachAssignees(rows: any[]): Promise<WorkItemView[]> {
  if (rows.length === 0) return [];
  const db = await getDb();
  const ids = rows.map((r) => r.id);
  const links = await db
    .select({ workItemId: workItemAssignees.workItemId, id: users.id, name: users.name })
    .from(workItemAssignees)
    .innerJoin(users, eq(workItemAssignees.userId, users.id))
    .where(inArray(workItemAssignees.workItemId, ids));
  const byItem = new Map<string, Assignee[]>();
  for (const l of links) {
    if (!byItem.has(l.workItemId)) byItem.set(l.workItemId, []);
    byItem.get(l.workItemId)!.push({ id: l.id, name: l.name });
  }
  return rows.map((r) => ({ ...decorate(r), assignees: byItem.get(r.id) ?? [] }));
}

export async function listWorkItems(filters?: {
  status?: string;
  departmentId?: string;
  ownerId?: string;
  q?: string;
}): Promise<WorkItemView[]> {
  const db = await getDb();
  const where = [];
  if (filters?.status) where.push(eq(workItems.status, filters.status as any));
  if (filters?.departmentId) where.push(eq(workItems.departmentId, filters.departmentId));
  if (filters?.ownerId) where.push(eq(workItems.ownerId, filters.ownerId));
  if (filters?.q) where.push(or(ilike(workItems.title, `%${filters.q}%`), ilike(workItems.notes, `%${filters.q}%`)));

  const rows = await db
    .select({
      id: workItems.id, title: workItems.title, notes: workItems.notes,
      ownerId: workItems.ownerId, ownerText: workItems.ownerText, ownerName: users.name,
      departmentId: workItems.departmentId, departmentName: departments.name,
      departmentColor: departments.color, priority: workItems.priority, status: workItems.status,
      dueDate: workItems.dueDate, source: workItems.source, createdAt: workItems.createdAt,
    })
    .from(workItems)
    .leftJoin(users, eq(workItems.ownerId, users.id))
    .leftJoin(departments, eq(workItems.departmentId, departments.id))
    .where(where.length ? and(...where) : undefined)
    .orderBy(desc(workItems.createdAt));

  return attachAssignees(rows);
}

export type GroupedWorkItems = {
  departmentId: string | null;
  departmentName: string;
  departmentColor: string | null;
  items: WorkItemView[];
}[];

export async function groupByDepartment(filters?: Parameters<typeof listWorkItems>[0]): Promise<GroupedWorkItems> {
  const items = await listWorkItems(filters);
  const map = new Map<string, GroupedWorkItems[number]>();
  for (const it of items) {
    const key = it.departmentId ?? "none";
    if (!map.has(key)) {
      map.set(key, {
        departmentId: it.departmentId,
        departmentName: it.departmentName ?? "Unassigned",
        departmentColor: it.departmentColor,
        items: [],
      });
    }
    map.get(key)!.items.push(it);
  }
  return Array.from(map.values()).sort((a, b) => b.items.length - a.items.length);
}

export async function workItemStats() {
  const items = await listWorkItems();
  const open = items.filter((i) => i.status !== "done").length;
  const done = items.filter((i) => i.status === "done").length;
  const inProgress = items.filter((i) => i.status === "in_progress").length;
  const delayed = items.filter((i) => i.status === "delayed" || (i.delayDays != null && i.delayDays > 0)).length;
  const completionRate = items.length ? Math.round((done / items.length) * 100) : 0;

  const byDept = new Map<string, { name: string; open: number; done: number }>();
  for (const i of items) {
    const k = i.departmentName ?? "Unassigned";
    if (!byDept.has(k)) byDept.set(k, { name: k, open: 0, done: 0 });
    if (i.status === "done") byDept.get(k)!.done++;
    else byDept.get(k)!.open++;
  }
  return {
    total: items.length, open, done, inProgress, delayed, completionRate,
    byDepartment: Array.from(byDept.values()).sort((a, b) => b.open - a.open),
  };
}

export type CreateWorkItemInput = {
  title: string;
  notes?: string | null;
  assigneeIds?: string[];
  ownerText?: string | null;
  departmentId?: string | null;
  priority?: string;
  status?: string;
  dueDate?: string | null;
  source?: string;
  sourceRef?: string | null;
};

export async function createWorkItem(input: CreateWorkItemInput, actorId?: string | null) {
  const db = await getDb();
  const assigneeIds = (input.assigneeIds ?? []).filter(Boolean);
  const [row] = await db
    .insert(workItems)
    .values({
      title: input.title,
      notes: input.notes ?? undefined,
      ownerId: assigneeIds[0] ?? undefined,
      ownerText: input.ownerText ?? undefined,
      departmentId: input.departmentId ?? undefined,
      priority: (input.priority as any) ?? "medium",
      status: (input.status as any) ?? "todo",
      dueDate: input.dueDate ?? undefined,
      source: (input.source as any) ?? "manual",
      sourceRef: input.sourceRef ?? undefined,
      createdBy: actorId ?? undefined,
    })
    .returning();
  if (assigneeIds.length) {
    await db.insert(workItemAssignees).values(assigneeIds.map((userId) => ({ workItemId: row.id, userId })));
  }
  await writeAudit({ actorId, action: "create", entityType: "work_item", entityId: row.id, after: row });
  return row;
}

/** Create several tasks at once (shared fields + per-row title/assignees). */
export async function createWorkItemsBulk(items: CreateWorkItemInput[], actorId?: string | null) {
  const created = [];
  for (const it of items) {
    if (!it.title?.trim()) continue;
    created.push(await createWorkItem(it, actorId));
  }
  return created;
}

export async function updateWorkItem(
  id: string,
  patch: Partial<CreateWorkItemInput>,
  actorId?: string | null,
) {
  const db = await getDb();
  const [before] = await db.select().from(workItems).where(eq(workItems.id, id));
  const [row] = await db
    .update(workItems)
    .set({
      ...(patch.title !== undefined ? { title: patch.title } : {}),
      ...(patch.notes !== undefined ? { notes: patch.notes ?? null } : {}),
      ...(patch.departmentId !== undefined ? { departmentId: patch.departmentId ?? null } : {}),
      ...(patch.priority !== undefined ? { priority: patch.priority as any } : {}),
      ...(patch.status !== undefined ? { status: patch.status as any } : {}),
      ...(patch.dueDate !== undefined ? { dueDate: patch.dueDate ?? null } : {}),
      updatedAt: new Date(),
    })
    .where(eq(workItems.id, id))
    .returning();

  // replace assignees if provided
  if (patch.assigneeIds) {
    const ids = patch.assigneeIds.filter(Boolean);
    await db.delete(workItemAssignees).where(eq(workItemAssignees.workItemId, id));
    if (ids.length) await db.insert(workItemAssignees).values(ids.map((userId) => ({ workItemId: id, userId })));
    await db.update(workItems).set({ ownerId: ids[0] ?? null }).where(eq(workItems.id, id));
  }
  await writeAudit({ actorId, action: "update", entityType: "work_item", entityId: id, before, after: row });
  return row;
}

export async function deleteWorkItem(id: string, actorId?: string | null) {
  const db = await getDb();
  const [before] = await db.select().from(workItems).where(eq(workItems.id, id));
  await db.delete(workItems).where(eq(workItems.id, id));
  await writeAudit({ actorId, action: "delete", entityType: "work_item", entityId: id, before });
}
