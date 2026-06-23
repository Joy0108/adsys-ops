import "server-only";
import { listPurchaseRequests, listOrders } from "./procurement";
import { listExpenses } from "./expenses";
import { listInventory } from "./inventory";
import { entityIdsForDepartments, getItemDepartments } from "./item-departments";

/** A cross-module "project status" view filtered by one or more departments. */
export async function projectDashboard(departmentIds: string[]) {
  const [prs, orders, expenses, inv] = await Promise.all([
    listPurchaseRequests(), listOrders(), listExpenses(), listInventory(),
  ]);
  const all = departmentIds.length === 0;
  const deptSet = new Set(departmentIds);

  const [prIds, orderIds, expIds] = all
    ? [null, null, null]
    : await Promise.all([
        entityIdsForDepartments("purchase_request", departmentIds),
        entityIdsForDepartments("order", departmentIds),
        entityIdsForDepartments("expense", departmentIds),
      ]);

  const fPrs = all ? prs : prs.filter((p) => prIds!.has(p.id));
  const fOrders = all ? orders : orders.filter((o) => orderIds!.has(o.id));
  const fExp = all ? expenses : expenses.filter((e) => expIds!.has(e.id));
  const fInv = all ? inv : inv.filter((i) => i.departmentId && deptSet.has(i.departmentId));

  // attach department tags for display
  const [prDepts, orderDepts, expDepts] = await Promise.all([
    getItemDepartments("purchase_request", fPrs.map((p) => p.id)),
    getItemDepartments("order", fOrders.map((o) => o.id)),
    getItemDepartments("expense", fExp.map((e) => e.id)),
  ]);

  const requests = {
    total: fPrs.length,
    pending: fPrs.filter((p) => p.status === "requested" || p.status === "in_review").length,
    approved: fPrs.filter((p) => p.status === "approved").length,
    ordered: fPrs.filter((p) => p.status === "ordered").length,
    rejected: fPrs.filter((p) => p.status === "rejected").length,
    items: fPrs.map((p) => ({ ...p, departments: prDepts.get(p.id) ?? [] })),
  };

  const orderValue = fOrders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.total), 0);
  const orderPaid = fOrders.reduce((s, o) => s + o.paid, 0);
  const orders_ = {
    total: fOrders.length,
    draft: fOrders.filter((o) => o.status === "draft").length,
    pendingApproval: fOrders.filter((o) => o.status === "draft" && o.approvalStatus === "pending").length,
    ordered: fOrders.filter((o) => o.status === "ordered").length,
    delivered: fOrders.filter((o) => o.status === "delivered").length,
    cancelled: fOrders.filter((o) => o.status === "cancelled").length,
    value: orderValue,
    paid: orderPaid,
    outstanding: fOrders.reduce((s, o) => s + (o.status === "cancelled" ? 0 : o.remaining), 0),
    items: fOrders.map((o) => ({ ...o, departments: orderDepts.get(o.id) ?? [] })),
  };

  const expenseTotal = fExp.reduce((s, e) => s + e.amountNum, 0);
  const expensesView = {
    total: expenseTotal,
    count: fExp.length,
    items: fExp.map((e) => ({ ...e, departments: expDepts.get(e.id) ?? [] })),
  };

  const inventoryView = {
    total: fInv.length,
    low: fInv.filter((i) => i.isLow).length,
    expiring: fInv.filter((i) => i.expiry === "red" || i.expiry === "amber").length,
    items: fInv,
  };

  return {
    departmentIds,
    requests,
    orders: orders_,
    expenses: expensesView,
    inventory: inventoryView,
    spend: orderPaid + expenseTotal,
  };
}
