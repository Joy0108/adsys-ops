import { relations } from "drizzle-orm";
import {
  boolean,
  date,
  index,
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
// Self-contained product: no Slack/AI tables.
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
  "ordered",
  "delivered",
  "cancelled",
]);

export const urgencyEnum = pgEnum("urgency", ["low", "normal", "high", "critical"]);

export const alertTypeEnum = pgEnum("alert_type", [
  "low_stock",
  "stockout_risk",
  "expiry",
]);

export const alertStatusEnum = pgEnum("alert_status", ["open", "ack", "resolved"]);

export const sourceEnum = pgEnum("source", ["manual", "import"]);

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
  role: roleEnum("role").default("member").notNull(),
  departmentId: uuid("department_id").references(() => departments.id),
  avatarUrl: text("avatar_url"),
  active: boolean("active").default(true).notNull(),
  canApprove: boolean("can_approve").default(false).notNull(), // order-approval access
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// ============================================================================
// Work items (tasks) — mirrors the Task Board CSV. Supports multiple assignees.
// ============================================================================
export const workItems = pgTable("work_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: workItemTypeEnum("type").default("task").notNull(),
  title: text("title").notNull(),
  description: text("description"),
  ownerId: uuid("owner_id").references(() => users.id), // primary assignee (compat)
  ownerText: text("owner_text"),
  departmentId: uuid("department_id").references(() => departments.id),
  priority: priorityEnum("priority").default("medium").notNull(),
  status: workStatusEnum("status").default("todo").notNull(),
  dueDate: date("due_date"),
  notes: text("notes"),
  parentId: uuid("parent_id"),
  source: sourceEnum("source").default("manual").notNull(),
  sourceRef: text("source_ref"),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("work_items_status_idx").on(t.status),
  index("work_items_department_idx").on(t.departmentId),
]);

export const workItemAssignees = pgTable("work_item_assignees", {
  id: uuid("id").defaultRandom().primaryKey(),
  workItemId: uuid("work_item_id")
    .references(() => workItems.id, { onDelete: "cascade" })
    .notNull(),
  userId: uuid("user_id")
    .references(() => users.id)
    .notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("work_item_assignees_work_item_idx").on(t.workItemId)]);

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
  // vendor management
  status: text("status").default("active").notNull(), // active | onboarding | inactive
  onboardedOn: date("onboarded_on"),
  certifications: text("certifications"),
  rating: integer("rating"), // 1..5
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const itemsMaster = pgTable("items_master", {
  id: uuid("id").defaultRandom().primaryKey(),
  sku: text("sku").unique(),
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
}, (t) => [
  index("purchase_requests_status_idx").on(t.status),
  index("purchase_requests_department_idx").on(t.departmentId),
]);

// purchase_orders = the ORDER HEADER (one vendor, many line items).
export const purchaseOrders = pgTable("purchase_orders", {
  id: uuid("id").defaultRandom().primaryKey(),
  poId: text("po_id"), // optional, variable — user fills it or leaves blank
  vendorId: uuid("vendor_id").references(() => vendors.id),
  departmentId: uuid("department_id").references(() => departments.id), // for expense attribution
  poDate: date("po_date"),
  paymentTerms: text("payment_terms"),
  pocId: uuid("poc_id").references(() => users.id),
  pocText: text("poc_text"),
  leadTimeDays: integer("lead_time_days"),
  expDelivery: date("exp_delivery"),
  deliveredOn: date("delivered_on"),
  status: poStatusEnum("status").default("draft").notNull(),
  notes: text("notes"),
  appliedToInventory: boolean("applied_to_inventory").default(false).notNull(),
  // approval gate: a new order starts as draft + pending; only an approved order
  // may move from draft to ordered.
  approvalStatus: text("approval_status").default("pending").notNull(), // pending | approved | rejected
  approvedById: uuid("approved_by_id").references(() => users.id),
  approvedAt: timestamp("approved_at", { withTimezone: true }),
  createdBy: uuid("created_by").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("purchase_orders_vendor_idx").on(t.vendorId),
  index("purchase_orders_status_idx").on(t.status),
  index("purchase_orders_department_idx").on(t.departmentId),
]);

// order line items — each is either an existing inventory item or a new one.
export const orderItems = pgTable("order_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => purchaseOrders.id, { onDelete: "cascade" })
    .notNull(),
  inventoryItemId: uuid("inventory_item_id").references(() => inventoryItems.id),
  itemName: text("item_name").notNull(),
  qty: real("qty").default(1).notNull(),
  unit: text("unit"),
  unitCost: numeric("unit_cost", { precision: 12, scale: 2 }),
  // when adding a brand new inventory item directly from the order:
  newCategory: text("new_category"),
  newLocation: text("new_location"),
  newSku: text("new_sku"),
  createdInventory: boolean("created_inventory").default(false).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("order_items_order_idx").on(t.orderId)]);

// dated installment payments against an order (sum = amount paid so far)
export const orderPayments = pgTable("order_payments", {
  id: uuid("id").defaultRandom().primaryKey(),
  orderId: uuid("order_id")
    .references(() => purchaseOrders.id, { onDelete: "cascade" })
    .notNull(),
  paidOn: date("paid_on").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  note: text("note"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("order_payments_order_idx").on(t.orderId),
  index("order_payments_paid_on_idx").on(t.paidOn),
]);

// ============================================================================
// Inventory — rack based (Combined_Inventory_Abhishek.xlsx)
// ============================================================================
export const inventoryItems = pgTable("inventory_items", {
  id: uuid("id").defaultRandom().primaryKey(),
  sku: text("sku"),
  name: text("name").notNull(),
  category: text("category"), // Bio Chem | Lab Component | Test Kit
  departmentId: uuid("department_id").references(() => departments.id),
  location: text("location"), // Rack 1 / Shelf 2 ...
  unit: text("unit"),
  packSize: text("pack_size"),
  baseStock: real("base_stock").default(0).notNull(),
  onHand: real("on_hand").default(0).notNull(),
  reorderLevel: real("reorder_level"),
  expiryDate: date("expiry_date"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("inventory_items_department_idx").on(t.departmentId),
  index("inventory_items_category_idx").on(t.category),
]);

export const stockMovements = pgTable("stock_movements", {
  id: uuid("id").defaultRandom().primaryKey(),
  inventoryItemId: uuid("inventory_item_id")
    .references(() => inventoryItems.id)
    .notNull(),
  movedAt: date("moved_at"),
  qtyTaken: real("qty_taken").notNull(), // negative = received (stock added)
  remaining: real("remaining"),
  takenById: uuid("taken_by_id").references(() => users.id),
  reorderFlag: boolean("reorder_flag").default(false).notNull(),
  notes: text("notes"),
  source: sourceEnum("source").default("manual").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("stock_movements_item_idx").on(t.inventoryItemId),
  index("stock_movements_moved_at_idx").on(t.movedAt),
]);

export const inventoryAlerts = pgTable("inventory_alerts", {
  id: uuid("id").defaultRandom().primaryKey(),
  inventoryItemId: uuid("inventory_item_id").references(() => inventoryItems.id),
  type: alertTypeEnum("type").notNull(),
  severity: priorityEnum("severity").default("medium").notNull(),
  daysToStockout: integer("days_to_stockout"),
  message: text("message").notNull(),
  status: alertStatusEnum("status").default("open").notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("inventory_alerts_item_status_idx").on(t.inventoryItemId, t.status),
  index("inventory_alerts_status_idx").on(t.status),
]);

// ============================================================================
// Attachments (quotes, POs, supporting docs) — stored as data URLs for a
// fully self-contained, zero-external-storage setup.
// ============================================================================
export const attachments = pgTable("attachments", {
  id: uuid("id").defaultRandom().primaryKey(),
  entityType: text("entity_type").notNull(), // 'purchase_request' | 'purchase_order' | ...
  entityId: uuid("entity_id").notNull(),
  fileName: text("file_name").notNull(),
  mimeType: text("mime_type"),
  sizeBytes: integer("size_bytes"),
  dataUrl: text("data_url").notNull(),
  uploadedById: uuid("uploaded_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("attachments_entity_idx").on(t.entityType, t.entityId)]);

// ============================================================================
// Cash / funds — for the financial dashboard. Net balance = sum(cash_entries)
// minus total order payments. amount is signed (positive = funds in).
// ============================================================================
export const cashEntries = pgTable("cash_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  entryDate: date("entry_date").notNull(),
  amount: numeric("amount", { precision: 16, scale: 2 }).notNull(),
  kind: text("kind").default("funds").notNull(), // funds | inflow | adjustment | grant
  note: text("note"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// standalone expenses recorded in Finance (not tied to a purchase order)
export const expenses = pgTable("expenses", {
  id: uuid("id").defaultRandom().primaryKey(),
  description: text("description").notNull(),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  expenseDate: date("expense_date").notNull(),
  note: text("note"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// generic multi-department tags for orders / purchase requests / expenses.
// entityType: 'order' | 'purchase_request' | 'expense'
export const itemDepartments = pgTable("item_departments", {
  id: uuid("id").defaultRandom().primaryKey(),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id").notNull(),
  departmentId: uuid("department_id").references(() => departments.id).notNull(),
}, (t) => [
  index("item_departments_entity_idx").on(t.entityType, t.entityId),
  index("item_departments_dept_idx").on(t.entityType, t.departmentId),
]);

// grants — lumpsum funding. Only affects the finance net balance when reflected
// (which creates a linked cash entry). Otherwise it lives in the Grants tab only.
export const grants = pgTable("grants", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull(),
  provider: text("provider"),
  value: numeric("value", { precision: 16, scale: 2 }).notNull(),
  receivedDate: date("received_date"),
  reflectInBalance: boolean("reflect_in_balance").default(false).notNull(),
  cashEntryId: uuid("cash_entry_id").references(() => cashEntries.id),
  note: text("note"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

export const reimbursementProviders = pgTable("reimbursement_providers", {
  id: uuid("id").defaultRandom().primaryKey(),
  name: text("name").notNull().unique(),
  notes: text("notes"),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// an expense/transaction associated with a reimbursement from a provider.
// sourceType: 'order_payment' | 'expense'
export const reimbursements = pgTable("reimbursements", {
  id: uuid("id").defaultRandom().primaryKey(),
  providerId: uuid("provider_id").references(() => reimbursementProviders.id).notNull(),
  sourceType: text("source_type").notNull(),
  sourceId: uuid("source_id"),
  sourceLabel: text("source_label"),
  amount: numeric("amount", { precision: 14, scale: 2 }).notNull(),
  receivedDate: date("received_date"),
  note: text("note"),
  createdById: uuid("created_by_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("reimbursements_provider_idx").on(t.providerId)]);

// ============================================================================
// Email notifications
// ============================================================================
export const notificationRecipients = pgTable("notification_recipients", {
  id: uuid("id").defaultRandom().primaryKey(),
  email: text("email").notNull().unique(),
  label: text("label"),
  active: boolean("active").default(true).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true }).defaultNow().notNull(),
});

// log of sent notifications — used to de-duplicate and for visibility
export const notificationLog = pgTable("notification_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  type: text("type").notNull(), // request_delayed | order_not_ordered | reorder_point
  entityType: text("entity_type"),
  entityId: uuid("entity_id"),
  dedupeKey: text("dedupe_key"),
  subject: text("subject").notNull(),
  recipients: text("recipients"),
  delivered: boolean("delivered").default(false).notNull(),
  sentAt: timestamp("sent_at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [index("notification_log_sent_idx").on(t.sentAt)]);

// ============================================================================
// Audit
// ============================================================================
export const auditLog = pgTable("audit_log", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorId: uuid("actor_id").references(() => users.id),
  actorText: text("actor_text"),
  action: text("action").notNull(),
  entityType: text("entity_type").notNull(),
  entityId: uuid("entity_id"),
  before: jsonb("before"),
  after: jsonb("after"),
  at: timestamp("at", { withTimezone: true }).defaultNow().notNull(),
}, (t) => [
  index("audit_log_at_idx").on(t.at),
  index("audit_log_entity_idx").on(t.entityType, t.entityId),
]);

// ============================================================================
// Relations
// ============================================================================
export const usersRelations = relations(users, ({ one, many }) => ({
  department: one(departments, {
    fields: [users.departmentId],
    references: [departments.id],
  }),
  ownedItems: many(workItems),
  assignments: many(workItemAssignees),
}));

export const departmentsRelations = relations(departments, ({ many }) => ({
  users: many(users),
  workItems: many(workItems),
}));

export const workItemsRelations = relations(workItems, ({ one, many }) => ({
  owner: one(users, { fields: [workItems.ownerId], references: [users.id] }),
  department: one(departments, {
    fields: [workItems.departmentId],
    references: [departments.id],
  }),
  assignees: many(workItemAssignees),
}));

export const workItemAssigneesRelations = relations(workItemAssignees, ({ one }) => ({
  workItem: one(workItems, {
    fields: [workItemAssignees.workItemId],
    references: [workItems.id],
  }),
  user: one(users, { fields: [workItemAssignees.userId], references: [users.id] }),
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

export const purchaseOrdersRelations = relations(purchaseOrders, ({ one, many }) => ({
  vendor: one(vendors, {
    fields: [purchaseOrders.vendorId],
    references: [vendors.id],
  }),
  department: one(departments, {
    fields: [purchaseOrders.departmentId],
    references: [departments.id],
  }),
  poc: one(users, { fields: [purchaseOrders.pocId], references: [users.id] }),
  items: many(orderItems),
  payments: many(orderPayments),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(purchaseOrders, {
    fields: [orderItems.orderId],
    references: [purchaseOrders.id],
  }),
  inventoryItem: one(inventoryItems, {
    fields: [orderItems.inventoryItemId],
    references: [inventoryItems.id],
  }),
}));

export const orderPaymentsRelations = relations(orderPayments, ({ one }) => ({
  order: one(purchaseOrders, {
    fields: [orderPayments.orderId],
    references: [purchaseOrders.id],
  }),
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

export const inventoryItemsRelations = relations(inventoryItems, ({ one }) => ({
  department: one(departments, {
    fields: [inventoryItems.departmentId],
    references: [departments.id],
  }),
}));

// Convenience: a single object for migrations/introspection
export const schema = {
  departments,
  users,
  workItems,
  workItemAssignees,
  vendors,
  itemsMaster,
  purchaseRequests,
  purchaseOrders,
  orderItems,
  orderPayments,
  inventoryItems,
  stockMovements,
  inventoryAlerts,
  attachments,
  cashEntries,
  expenses,
  itemDepartments,
  grants,
  reimbursementProviders,
  reimbursements,
  notificationRecipients,
  notificationLog,
  auditLog,
};

// Inferred types
export type User = typeof users.$inferSelect;
export type Department = typeof departments.$inferSelect;
export type WorkItem = typeof workItems.$inferSelect;
export type NewWorkItem = typeof workItems.$inferInsert;
export type WorkItemAssignee = typeof workItemAssignees.$inferSelect;
export type Vendor = typeof vendors.$inferSelect;
export type ItemMaster = typeof itemsMaster.$inferSelect;
export type PurchaseRequest = typeof purchaseRequests.$inferSelect;
export type PurchaseOrder = typeof purchaseOrders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type OrderPayment = typeof orderPayments.$inferSelect;
export type InventoryItem = typeof inventoryItems.$inferSelect;
export type StockMovement = typeof stockMovements.$inferSelect;
export type InventoryAlert = typeof inventoryAlerts.$inferSelect;
export type Attachment = typeof attachments.$inferSelect;
export type CashEntry = typeof cashEntries.$inferSelect;
export type Expense = typeof expenses.$inferSelect;
export type ItemDepartment = typeof itemDepartments.$inferSelect;
export type Grant = typeof grants.$inferSelect;
export type ReimbursementProvider = typeof reimbursementProviders.$inferSelect;
export type Reimbursement = typeof reimbursements.$inferSelect;
export type NotificationRecipient = typeof notificationRecipients.$inferSelect;
export type NotificationLog = typeof notificationLog.$inferSelect;
