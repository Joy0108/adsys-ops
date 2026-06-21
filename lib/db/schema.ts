import { relations, sql } from "drizzle-orm";
import {
  boolean,
  date,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  real,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";

// ============================================================================
// Enums — mirror the language used in the Adsys spreadsheets where possible.
// ============================================================================
export const roleEnum = pgEnum("role", [
  "admin",
  "manager",
  "procurement",
  "inventory",
  "finance",
  "member",
]);

export const workItemTypeEnum = pgEnum("work_item_type", [
  "task",
  "epic",
  "project",
  "story",
  "subtask",
  "bug",
  "procurement_request",
  "inventory_request",
  "approval_request",
  "compliance",
]);

export const priorityEnum = pgEnum("priority", ["low", "medium", "high", "urgent"]);

export const workStatusEnum = pgEnum("work_status", [
  "todo",
  "in_progress",
  "waiting",
  "delayed",
  "done",
  "blocked",
]);

export const prStatusEnum = pgEnum("pr_status", [
  "requested",
  "in_review",
  "approved",
  "rejected",
  "ordered",
]);

export const poStatusEnum = pgEnum("po_status", [
  "draft",
  "approved",
  "ordered",
  "delivered",
  "closed",
  "cancelled",
]);

export const approvalStatusEnum = pgEnum("approval_status", [
  "pending",
  "approved",
  "rejected",
  "escalated",
]);

export const urgencyEnum = pgEnum("urgency", ["low", "normal", "high", "critical"]);

export const alertTypeEnum = pgEnum("alert_type", [
  "low_stock",
  "expiry",
  "stockout_risk",
]);

export const alertStatusEnum = pgEnum("alert_status", ["open", "ack", "resolved"]);

export const sourceEnum = pgEnum("source", ["manual", "slack", "ai", "import"]);

export const aiStatusEnum = pgEnum("ai_status", [
  "draft",
  "auto_committed",
  "confirmed",
  "rejected",
  "undone",
]);

// ============================================================================
// People & org
// ============================================================================
export const departments = pgTable("departments", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  color: text("color"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  email: text("email").unique(),
  slackUserId: text("slack_user_id").unique(),
  role: roleEnum("role").default("member").notNull(),
  departmentId: uuid("department_id").references(() => departments.id),
  avatarUrl: text("avatar_url"),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// Work items (tasks + future types) — mirrors the Task Board CSV
// ============================================================================
export const workItems = pgTable("work_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: workItemTypeEnum("type").default("task").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  ownerId: uuid("owner_id").references(() => users.id),
  // free-text owner kept from the sheet (e.g. "Hardik / Shubham / Aadi", "Unassigned")
  ownerText: text("owner_text"),
  departmentId: uuid("department_id").references(() => departments.id),
  priority: priorityEnum("priority").default("medium").notNull(),
  status: workStatusEnum("status").default("todo").notNull(),
  dueDate: date("due_date"),
  notes: text("notes"),
  parentId: uuid("parent_id"),
  source: sourceEnum("source").default("manual").notNull(),
  sourceRef: text("source_ref"), // slack ts / message permalink
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// Daily updates from Slack #daily-updates
// ============================================================================
export const dailyUpdates = pgTable("daily_updates", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id").references(() => users.id),
  slackTs: text("slack_ts"),
  rawText: text("raw_text").notNull(),
  summary: text("summary"),
  extracted: jsonb("extracted").$type<Record<string, unknown>>(),
  status: aiStatusEnum("status").default("draft").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// Procurement — Zoho-aligned (Procurement_Adsys.xlsx)
// ============================================================================
export const vendors = pgTable("vendors", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  contactPerson: text("contact_person"),
  phone: text("phone"),
  email: text("email"),
  city: text("city"),
  defaultPaymentTerms: text("default_payment_terms"),
  leadTimeDays: integer("lead_time_days"),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const itemsMaster = pgTable("items_master", {
  id: uuid("id").defaultRandom().primaryKey(),
  sku: text("sku").unique(), // AM/RM/KIT/001 ...
  name: text("name").notNull(),
  category: text("category"),
  unit: text("unit"),
  stdPrice: numeric("std_price", { precision: 12, scale: 2 }),
  preferredVendorId: uuid("preferred_vendor_id").references(() => vendors.id),
  specs: text("specs"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const purchaseRequests = pgTable("purchase_requests", {
  id: uuid("id").defaultRandom().primaryKey(),
  itemId: uuid("item_id").references(() => itemsMaster.id),
  itemText: text("item_text").notNull(),
  qty: real("qty"),
  unit: text("unit"),
  purpose: text("purpose"),
  departmentId: uuid("department_id").references(() => departments.id),
  requestedById: uuid("requested_by_id").references(() => users.id),
  urgency: urgencyEnum("urgency").default("normal").notNull(),
  status: prStatusEnum("status").default("requested").notNull(),
  source: sourceEnum("source").default("manual").notNull(),
  sourceRef: text("source_ref"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const purchaseOrders = pgTable("purchase_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  zohoPoId: text("zoho_po_id"), // PO-00098 ...
  prId: uuid("pr_id").references(() => purchaseRequests.id),
  vendorId: uuid("vendor_id").references(() => vendors.id),
  poDate: date("po_date"),
  unitCost: numeric("unit_cost", { precision: 12, scale: 2 }),
  totalValue: numeric("total_value", { precision: 14, scale: 2 }),
  paymentTerms: text("payment_terms"),
  pocId: uuid("poc_id").references(() => users.id),
  pocText: text("poc_text"),
  leadTimeDays: integer("lead_time_days"),
  expDelivery: date("exp_delivery"),
  deliveredOn: date("delivered_on"),
  status: poStatusEnum("status").default("draft").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const approvals = pgTable("approvals", {
  id: uuid("id").defaultRandom().primaryKey(),
  entityType: text("entity_type").notNull(), // 'purchase_request' | 'purchase_order' | ...
  entityId: uuid("entity_id"),
  entityLabel: text("entity_label"), // human label e.g. "PO-104"
  approverId: uuid("approver_id").references(() => users.id),
  status: approvalStatusEnum("status").default("pending").notNull(),
  slaDue: timestamp("sla_due", { withTimezone: true }),
  decidedAt: timestamp("decided_at", { withTimezone: true }),
  note: text("note"),
  source: sourceEnum("source").default("manual").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// Inventory — rack based (Combined_Inventory_Abhishek.xlsx)
// ============================================================================
export const inventoryItems = pgTable("inventory_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  sku: text("sku"),
  name: text("name").notNull(),
  category: text("category"), // Bio Chem | Lab Component | Test Kit
  location: text("location"), // Rack 1 / Shelf 2 ...
  unit: text("unit"),
  packSize: text("pack_size"),
  baseStock: real("base_stock").default(0).notNull(),
  onHand: real("on_hand").default(0).notNull(),
  reorderLevel: real("reorder_level"),
  expiryDate: date("expiry_date"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const stockMovements = pgTable("stock_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  inventoryItemId: uuid("inventory_item_id")
    .references(() => inventoryItems.id)
    .notNull(),
  movedAt: date("moved_at"),
  qtyTaken: real("qty_taken").notNull(),
  remaining: real("remaining"),
  takenById: uuid("taken_by_id").references(() => users.id),
  reorderFlag: boolean("reorder_flag").default(false).notNull(),
  notes: text("notes"),
  source: sourceEnum("source").default("manual").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const inventoryAlerts = pgTable("inventory_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  inventoryItemId: uuid("inventory_item_id").references(() => inventoryItems.id),
  type: alertTypeEnum("type").notNull(),
  severity: priorityEnum("severity").default("medium").notNull(),
  daysToStockout: integer("days_to_stockout"),
  message: text("message").notNull(),
  status: alertStatusEnum("status").default("open").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// AI + audit
// ============================================================================
export const aiEvents = pgTable("ai_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  slackTs: text("slack_ts"),
  channel: text("channel"),
  rawText: text("raw_text").notNull(),
  intent: text("intent"),
  confidence: real("confidence"),
  draft: jsonb("draft").$type<Record<string, unknown>>(),
  targetTable: text("target_table"),
  targetId: uuid("target_id"),
  status: aiStatusEnum("status").default("draft").notNull(),
  modelUsed: text("model_used"),
  summary: text("summary"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const auditLog = pgTable("audit_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id").references(() => users.id),
  actorText: text("actor_text"),
  action: text("action").notNull(), // create | update | delete | confirm | undo
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// Relations
// ============================================================================
export const usersRelations = relations(users, ({ one, many }) => ({
  department: one(departments, {
    fields: [users.departmentId],
    references: [departments.id],
  }),
  ownedItems: many(workItems),
}));

export const departmentsRelations = relations(departments, ({ many }) => ({
  users: many(users),
  workItems: many(workItems),
}));

export const workItemsRelations = relations(workItems, ({ one }) => ({
  owner: one(users, { fields: [workItems.ownerId], references: [users.id] }),
  department: one(departments, {
    fields: [workItems.departmentId],
    references: [departments.id],
  }),
}));

export const purchaseRequestsRelations = relations(purchaseRequests, ({ one }) => ({
  item: one(itemsMaster, {
    fields: [purchaseRequests.itemId],
    references: [itemsMaster.id],
  }),
  department: one(departments, {
    fields: [purchaseRequests.departmentId],
    references: [departments.id],
  }),
  requestedBy: one(users, {
    fields: [purchaseRequests.requestedById],
    references: [users.id],
  }),
}));

export const purchaseOrdersRelations = relations(purchaseOrders, ({ one }) => ({
  vendor: one(vendors, {
    fields: [purchaseOrders.vendorId],
    references: [vendors.id],
  }),
  request: one(purchaseRequests, {
    fields: [purchaseOrders.prId],
    references: [purchaseRequests.id],
  }),
  poc: one(users, { fields: [purchaseOrders.pocId], references: [users.id] }),
}));

export const itemsMasterRelations = relations(itemsMaster, ({ one }) => ({
  preferredVendor: one(vendors, {
    fields: [itemsMaster.preferredVendorId],
    references: [vendors.id],
  }),
}));

export const stockMovementsRelations = relations(stockMovements, ({ one }) => ({
  item: one(inventoryItems, {
    fields: [stockMovements.inventoryItemId],
    references: [inventoryItems.id],
  }),
  takenBy: one(users, {
    fields: [stockMovements.takenById],
    references: [users.id],
  }),
}));

export const inventoryAlertsRelations = relations(inventoryAlerts, ({ one }) => ({
  item: one(inventoryItems, {
    fields: [inventoryAlerts.inventoryItemId],
    references: [inventoryItems.id],
  }),
}));

// Convenience: a single object for migrations/introspection
export const schema = {
  departments,
  users,
  workItems,
  dailyUpdates,
  vendors,
  itemsMaster,
  purchaseRequests,
  purchaseOrders,
  approvals,
  inventoryItems,
  stockMovements,
  inventoryAlerts,
  aiEvents,
  auditLog,
};

// Inferred types for use across the app
export type User = typeof users.$inferSelect;
export type Department = typeof departments.$inferSelect;
export type WorkItem = typeof workItems.$inferSelect;
export type NewWorkItem = typeof workItems.$inferInsert;
export type Vendor = typeof vendors.$inferSelect;
export type ItemMaster = typeof itemsMaster.$inferSelect;
export type PurchaseRequest = typeof purchaseRequests.$inferSelect;
export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type Approval = typeof approvals.$inferSelect;
export type InventoryItem = typeof inventoryItems.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
export type InventoryAlert = typeof inventoryAlerts.$inferSelect;
export type AiEvent = typeof aiEvents.$inferSelect;

export const _sql = sql; // re-export to keep tree-shaking honest in some bundlers
