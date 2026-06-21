"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, PackagePlus, Info } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Separator } from "@/components/ui/separator";
import {
  createOrderAction,
} from "@/app/(app)/procurement/actions";
import type {
  CreateOrderInput,
  OrderLineInput,
} from "@/lib/domain/procurement";

type VendorOption = { id: string; name: string };
type InventoryOption = {
  id: string;
  name: string;
  sku?: string | null;
  unit?: string | null;
  location: string | null;
  onHand: number;
};

const NEW_ITEM = "__new__";
const NO_VENDOR = "__none__";
const CATEGORY_OPTIONS = ["Bio Chem", "Lab Component", "Test Kit", "Other"];

type Line = {
  key: string;
  // "" = not chosen yet, NEW_ITEM = create new, else inventory item id
  selection: string;
  itemName: string;
  qty: string;
  unit: string;
  unitCost: string;
  newCategory: string;
  newLocation: string;
  newSku: string;
};

let keySeq = 0;
function blankLine(): Line {
  keySeq += 1;
  return {
    key: `line-${keySeq}`,
    selection: "",
    itemName: "",
    qty: "1",
    unit: "",
    unitCost: "",
    newCategory: "Bio Chem",
    newLocation: "",
    newSku: "",
  };
}

function today() {
  return new Date().toISOString().slice(0, 10);
}

export function NewOrderDialog({
  vendors,
  inventoryOptions,
  categories,
  defaultOpen = false,
  trigger,
}: {
  vendors: VendorOption[];
  inventoryOptions: InventoryOption[];
  categories: string[];
  defaultOpen?: boolean;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(defaultOpen);
  const [pending, startTransition] = React.useTransition();

  const [poId, setPoId] = React.useState("");
  const [vendorId, setVendorId] = React.useState<string>(NO_VENDOR);
  const [poDate, setPoDate] = React.useState(today());
  const [expDelivery, setExpDelivery] = React.useState("");
  const [paymentTerms, setPaymentTerms] = React.useState("");
  const [status, setStatus] = React.useState("ordered");
  const [notes, setNotes] = React.useState("");
  const [lines, setLines] = React.useState<Line[]>([blankLine()]);

  // Merge any extra categories from data into the standard options.
  const categoryChoices = React.useMemo(() => {
    const set = new Set<string>(CATEGORY_OPTIONS);
    for (const c of categories) if (c) set.add(c);
    return Array.from(set);
  }, [categories]);

  function reset() {
    setPoId("");
    setVendorId(NO_VENDOR);
    setPoDate(today());
    setExpDelivery("");
    setPaymentTerms("");
    setStatus("ordered");
    setNotes("");
    setLines([blankLine()]);
  }

  function updateLine(key: string, patch: Partial<Line>) {
    setLines((prev) =>
      prev.map((l) => (l.key === key ? { ...l, ...patch } : l)),
    );
  }

  function onSelectItem(key: string, value: string) {
    if (value === NEW_ITEM) {
      updateLine(key, { selection: NEW_ITEM, itemName: "" });
      return;
    }
    const opt = inventoryOptions.find((o) => o.id === value);
    updateLine(key, {
      selection: value,
      itemName: opt?.name ?? "",
      unit: opt?.unit ?? "",
    });
  }

  function addLine() {
    setLines((prev) => [...prev, blankLine()]);
  }

  function removeLine(key: string) {
    setLines((prev) =>
      prev.length === 1 ? prev : prev.filter((l) => l.key !== key),
    );
  }

  function submit() {
    if (lines.length === 0) {
      toast.error("Add at least one item.");
      return;
    }

    const items: OrderLineInput[] = [];
    for (const l of lines) {
      if (!l.selection) {
        toast.error("Pick an item for every line.");
        return;
      }
      const qtyNum = Number(l.qty);
      if (!l.qty.trim() || Number.isNaN(qtyNum) || qtyNum <= 0) {
        toast.error("Each line needs a valid quantity.");
        return;
      }
      const costNum = l.unitCost.trim() === "" ? null : Number(l.unitCost);
      if (costNum != null && Number.isNaN(costNum)) {
        toast.error("Unit cost must be a number.");
        return;
      }

      if (l.selection === NEW_ITEM) {
        if (!l.itemName.trim()) {
          toast.error("New items need a name.");
          return;
        }
        const cat =
          l.newCategory === "Other" ? null : l.newCategory.trim() || null;
        items.push({
          inventoryItemId: null,
          itemName: l.itemName.trim(),
          qty: qtyNum,
          unit: l.unit.trim() || null,
          unitCost: costNum,
          newCategory: cat,
          newLocation: l.newLocation.trim() || null,
          newSku: l.newSku.trim() || null,
        });
      } else {
        items.push({
          inventoryItemId: l.selection,
          itemName: l.itemName.trim(),
          qty: qtyNum,
          unit: l.unit.trim() || null,
          unitCost: costNum,
        });
      }
    }

    const input: CreateOrderInput = {
      poId: poId.trim() || null,
      vendorId: vendorId === NO_VENDOR ? null : vendorId,
      status,
      poDate: poDate || null,
      expDelivery: expDelivery || null,
      paymentTerms: paymentTerms.trim() || null,
      notes: notes.trim() || null,
      items,
    };

    startTransition(async () => {
      const res = await createOrderAction(input);
      if (res.ok) {
        toast.success(
          status === "delivered"
            ? "Order created and pushed to inventory."
            : "Order created.",
        );
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not create order.");
      }
    });
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (!o) reset();
      }}
    >
      <DialogTrigger asChild>
        {trigger ?? (
          <Button size="sm">
            <Plus className="mr-1.5 h-4 w-4" />
            New Order
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
        <DialogHeader>
          <DialogTitle>New purchase order</DialogTitle>
          <DialogDescription>
            Record a purchase order and its line items.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          {/* header fields */}
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="po-id">PO ID</Label>
              <Input
                id="po-id"
                placeholder="optional"
                value={poId}
                onChange={(e) => setPoId(e.target.value)}
              />
              <p className="text-[11px] text-muted-foreground">
                Leave blank if not assigned yet.
              </p>
            </div>
            <div className="grid gap-1.5">
              <Label>Vendor</Label>
              <Select value={vendorId} onValueChange={setVendorId}>
                <SelectTrigger>
                  <SelectValue placeholder="Select vendor…" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={NO_VENDOR}>No vendor</SelectItem>
                  {vendors.map((v) => (
                    <SelectItem key={v.id} value={v.id}>
                      {v.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="grid gap-1.5">
              <Label htmlFor="po-date">Order date</Label>
              <Input
                id="po-date"
                type="date"
                value={poDate}
                onChange={(e) => setPoDate(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="po-exp">Expected delivery</Label>
              <Input
                id="po-exp"
                type="date"
                value={expDelivery}
                onChange={(e) => setExpDelivery(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="draft">Draft</SelectItem>
                  <SelectItem value="ordered">Ordered</SelectItem>
                  <SelectItem value="delivered">Delivered</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="po-terms">Payment terms</Label>
            <Input
              id="po-terms"
              placeholder="e.g. Net 30 (optional)"
              value={paymentTerms}
              onChange={(e) => setPaymentTerms(e.target.value)}
            />
          </div>

          <Separator />

          {/* line items */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <Label className="text-sm font-medium">Line items</Label>
              <Button size="sm" variant="outline" onClick={addLine}>
                <Plus className="mr-1.5 h-4 w-4" />
                Add item
              </Button>
            </div>

            <div className="space-y-3">
              {lines.map((l, idx) => {
                const isNew = l.selection === NEW_ITEM;
                return (
                  <div
                    key={l.key}
                    className="space-y-3 rounded-lg border bg-card/40 p-3"
                  >
                    <div className="flex items-start gap-2">
                      <div className="grid flex-1 gap-1.5">
                        <Label className="text-xs text-muted-foreground">
                          Item {idx + 1}
                        </Label>
                        <Select
                          value={l.selection}
                          onValueChange={(v) => onSelectItem(l.key, v)}
                        >
                          <SelectTrigger>
                            <SelectValue placeholder="Choose an item…" />
                          </SelectTrigger>
                          <SelectContent>
                            {inventoryOptions.map((o) => (
                              <SelectItem key={o.id} value={o.id}>
                                {o.name}
                                {o.location ? ` · ${o.location}` : ""}
                              </SelectItem>
                            ))}
                            <SelectItem value={NEW_ITEM}>
                              ➕ New inventory item
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                      {lines.length > 1 && (
                        <Button
                          size="icon"
                          variant="ghost"
                          className="mt-6 h-9 w-9 shrink-0 text-muted-foreground hover:text-destructive"
                          onClick={() => removeLine(l.key)}
                          aria-label="Remove item"
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      )}
                    </div>

                    {isNew && (
                      <>
                        <div className="flex items-center gap-1.5 text-[11px] text-info">
                          <PackagePlus className="h-3.5 w-3.5" />
                          New inventory item — created on delivery.
                        </div>
                        <div className="grid gap-1.5">
                          <Label
                            htmlFor={`${l.key}-name`}
                            className="text-xs text-muted-foreground"
                          >
                            Item name
                          </Label>
                          <Input
                            id={`${l.key}-name`}
                            placeholder="e.g. Glucose reagent"
                            value={l.itemName}
                            onChange={(e) =>
                              updateLine(l.key, { itemName: e.target.value })
                            }
                          />
                        </div>
                        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                          <div className="grid gap-1.5">
                            <Label className="text-xs text-muted-foreground">
                              Category
                            </Label>
                            <Select
                              value={l.newCategory}
                              onValueChange={(v) =>
                                updateLine(l.key, { newCategory: v })
                              }
                            >
                              <SelectTrigger>
                                <SelectValue />
                              </SelectTrigger>
                              <SelectContent>
                                {categoryChoices.map((c) => (
                                  <SelectItem key={c} value={c}>
                                    {c}
                                  </SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </div>
                          <div className="grid gap-1.5">
                            <Label
                              htmlFor={`${l.key}-loc`}
                              className="text-xs text-muted-foreground"
                            >
                              Rack / Location
                            </Label>
                            <Input
                              id={`${l.key}-loc`}
                              placeholder="e.g. Rack A2"
                              value={l.newLocation}
                              onChange={(e) =>
                                updateLine(l.key, {
                                  newLocation: e.target.value,
                                })
                              }
                            />
                          </div>
                          <div className="grid gap-1.5">
                            <Label
                              htmlFor={`${l.key}-sku`}
                              className="text-xs text-muted-foreground"
                            >
                              SKU
                            </Label>
                            <Input
                              id={`${l.key}-sku`}
                              placeholder="optional"
                              value={l.newSku}
                              onChange={(e) =>
                                updateLine(l.key, { newSku: e.target.value })
                              }
                            />
                          </div>
                        </div>
                      </>
                    )}

                    {l.selection && (
                      <div className="grid grid-cols-3 gap-3">
                        <div className="grid gap-1.5">
                          <Label
                            htmlFor={`${l.key}-qty`}
                            className="text-xs text-muted-foreground"
                          >
                            Qty
                          </Label>
                          <Input
                            id={`${l.key}-qty`}
                            type="number"
                            inputMode="decimal"
                            value={l.qty}
                            onChange={(e) =>
                              updateLine(l.key, { qty: e.target.value })
                            }
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label
                            htmlFor={`${l.key}-unit`}
                            className="text-xs text-muted-foreground"
                          >
                            Unit
                          </Label>
                          <Input
                            id={`${l.key}-unit`}
                            placeholder="box, pcs…"
                            value={l.unit}
                            onChange={(e) =>
                              updateLine(l.key, { unit: e.target.value })
                            }
                          />
                        </div>
                        <div className="grid gap-1.5">
                          <Label
                            htmlFor={`${l.key}-cost`}
                            className="text-xs text-muted-foreground"
                          >
                            Unit cost (₹)
                          </Label>
                          <Input
                            id={`${l.key}-cost`}
                            type="number"
                            inputMode="decimal"
                            placeholder="optional"
                            value={l.unitCost}
                            onChange={(e) =>
                              updateLine(l.key, { unitCost: e.target.value })
                            }
                          />
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="po-notes">Notes</Label>
            <Textarea
              id="po-notes"
              placeholder="Anything worth noting about this order…"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
            />
          </div>

          <div className="flex items-start gap-2 rounded-md border border-info/30 bg-info/10 p-3 text-xs text-muted-foreground">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-info" />
            <span>
              Set status to <span className="font-medium">Delivered</span> to
              push these into Inventory automatically — existing items get more
              stock, new items are created.
            </span>
          </div>
        </div>

        <DialogFooter>
          <Button
            variant="outline"
            onClick={() => setOpen(false)}
            disabled={pending}
          >
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Creating…" : "Create order"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
