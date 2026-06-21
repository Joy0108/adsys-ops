"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  createItemAction,
  updateItemAction,
} from "@/app/(app)/inventory/actions";

export type ItemDialogItem = {
  id: string;
  name: string;
  sku: string | null;
  category: string | null;
  departmentId: string | null;
  location: string | null;
  unit: string | null;
  packSize: string | null;
  onHand: number;
  reorderLevel: number | null;
  expiryDate: string | null;
};

export type DepartmentOption = { id: string; name: string };

// Known categories; anything else is treated as a custom ("Other") value.
const KNOWN_CATEGORIES = ["Bio Chem", "Lab Component", "Test Kit"];
const OTHER = "__other__";
const NONE = "__none__";

function num(v: string): number | null {
  const t = v.trim();
  if (t === "") return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}

export function ItemDialog({
  item,
  departments = [],
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  trigger,
}: {
  item?: ItemDialogItem;
  departments?: DepartmentOption[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const isEdit = !!item;

  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = (v: boolean) => {
    if (!isControlled) setUncontrolledOpen(v);
    onOpenChange?.(v);
  };

  const initialCategory = item?.category ?? "";
  const categoryIsKnown =
    initialCategory === "" || KNOWN_CATEGORIES.includes(initialCategory);

  const [name, setName] = React.useState(item?.name ?? "");
  const [sku, setSku] = React.useState(item?.sku ?? "");
  const [categorySel, setCategorySel] = React.useState<string>(
    initialCategory === "" ? "" : categoryIsKnown ? initialCategory : OTHER,
  );
  const [categoryOther, setCategoryOther] = React.useState<string>(
    categoryIsKnown ? "" : initialCategory,
  );
  const [departmentId, setDepartmentId] = React.useState<string>(
    item?.departmentId ?? NONE,
  );
  const [location, setLocation] = React.useState(item?.location ?? "");
  const [unit, setUnit] = React.useState(item?.unit ?? "");
  const [packSize, setPackSize] = React.useState(item?.packSize ?? "");
  const [onHand, setOnHand] = React.useState(
    item?.onHand != null ? String(item.onHand) : "",
  );
  const [reorderLevel, setReorderLevel] = React.useState(
    item?.reorderLevel != null ? String(item.reorderLevel) : "",
  );
  const [expiryDate, setExpiryDate] = React.useState(item?.expiryDate ?? "");
  const [pending, startTransition] = React.useTransition();

  // Re-sync local state whenever the dialog is (re)opened in edit mode.
  React.useEffect(() => {
    if (!open) return;
    setName(item?.name ?? "");
    setSku(item?.sku ?? "");
    const cat = item?.category ?? "";
    const known = cat === "" || KNOWN_CATEGORIES.includes(cat);
    setCategorySel(cat === "" ? "" : known ? cat : OTHER);
    setCategoryOther(known ? "" : cat);
    setDepartmentId(item?.departmentId ?? NONE);
    setLocation(item?.location ?? "");
    setUnit(item?.unit ?? "");
    setPackSize(item?.packSize ?? "");
    setOnHand(item?.onHand != null ? String(item.onHand) : "");
    setReorderLevel(item?.reorderLevel != null ? String(item.reorderLevel) : "");
    setExpiryDate(item?.expiryDate ?? "");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id]);

  function resolvedCategory(): string | null {
    if (categorySel === "") return null;
    if (categorySel === OTHER) return categoryOther.trim() || null;
    return categorySel;
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      toast.error("Item name is required.");
      return;
    }

    const payload = {
      name: name.trim(),
      sku: sku.trim() || null,
      category: resolvedCategory(),
      departmentId: departmentId === NONE ? null : departmentId,
      location: location.trim() || null,
      unit: unit.trim() || null,
      packSize: packSize.trim() || null,
      onHand: num(onHand) ?? 0,
      reorderLevel: num(reorderLevel),
      expiryDate: expiryDate || null,
    };

    startTransition(async () => {
      try {
        const res =
          isEdit && item
            ? await updateItemAction(item.id, payload)
            : await createItemAction(payload);
        if (res.ok) {
          toast.success(isEdit ? "Item updated." : "Item added.");
          setOpen(false);
          router.refresh();
        } else {
          toast.error(res.error ?? "Could not save item.");
        }
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to save item.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        !isEdit && (
          <DialogTrigger asChild>
            <Button size="sm">
              <Plus className="mr-1.5 h-4 w-4" />
              New Item
            </Button>
          </DialogTrigger>
        )
      )}
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{isEdit ? "Edit item" : "New inventory item"}</DialogTitle>
          <DialogDescription>
            {isEdit
              ? "Update rack stock, reorder level and expiry."
              : "Add a new item to the rack with its starting stock."}
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4 py-1">
          <div className="grid gap-1.5">
            <Label htmlFor="it-name">Name</Label>
            <Input
              id="it-name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Glucose reagent kit"
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="it-sku">SKU</Label>
              <Input
                id="it-sku"
                value={sku}
                onChange={(e) => setSku(e.target.value)}
                placeholder="Optional code"
              />
            </div>
            <div className="grid gap-1.5">
              <Label>Category</Label>
              <Select value={categorySel} onValueChange={setCategorySel}>
                <SelectTrigger>
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {KNOWN_CATEGORIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {c}
                    </SelectItem>
                  ))}
                  <SelectItem value={OTHER}>Other…</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          {categorySel === OTHER && (
            <div className="grid gap-1.5">
              <Label htmlFor="it-cat-other">Custom category</Label>
              <Input
                id="it-cat-other"
                value={categoryOther}
                onChange={(e) => setCategoryOther(e.target.value)}
                placeholder="Type a category name…"
              />
            </div>
          )}

          <div className="grid gap-1.5">
            <Label>Department</Label>
            <Select value={departmentId} onValueChange={setDepartmentId}>
              <SelectTrigger>
                <SelectValue placeholder="No department" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={NONE}>No department</SelectItem>
                {departments.map((d) => (
                  <SelectItem key={d.id} value={d.id}>
                    {d.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="it-loc">Location / Rack</Label>
              <Input
                id="it-loc"
                value={location}
                onChange={(e) => setLocation(e.target.value)}
                placeholder="e.g. Rack B-2"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="it-unit">Unit</Label>
              <Input
                id="it-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
                placeholder="box, vial, kit…"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="it-pack">Pack size</Label>
              <Input
                id="it-pack"
                value={packSize}
                onChange={(e) => setPackSize(e.target.value)}
                placeholder="e.g. 100 tests"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="it-expiry">Expiry date</Label>
              <Input
                id="it-expiry"
                type="date"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="it-onhand">On hand</Label>
              <Input
                id="it-onhand"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={onHand}
                onChange={(e) => setOnHand(e.target.value)}
                placeholder="0"
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="it-reorder">Reorder level</Label>
              <Input
                id="it-reorder"
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={reorderLevel}
                onChange={(e) => setReorderLevel(e.target.value)}
                placeholder="e.g. 10"
              />
            </div>
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setOpen(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending
                ? "Saving…"
                : isEdit
                  ? "Save changes"
                  : "Add item"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
