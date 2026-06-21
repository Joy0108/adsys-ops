"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { PackageMinus } from "lucide-react";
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
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { logWithdrawalAction } from "@/app/(app)/inventory/actions";

// Matches the shape of listInventoryOptions().
export type WithdrawalItem = {
  id: string;
  name: string;
  sku?: string | null;
  location: string | null;
  onHand: number;
  unit: string | null;
};

export function WithdrawalDialog({
  items,
  open: controlledOpen,
  defaultOpen = false,
  onOpenChange,
  trigger,
}: {
  items: WithdrawalItem[];
  open?: boolean;
  defaultOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [uncontrolledOpen, setUncontrolledOpen] = React.useState(defaultOpen);
  const isControlled = controlledOpen !== undefined;
  const open = isControlled ? controlledOpen : uncontrolledOpen;
  const setOpen = (v: boolean) => {
    if (!isControlled) setUncontrolledOpen(v);
    onOpenChange?.(v);
  };

  const [itemId, setItemId] = React.useState<string>("");
  const [qty, setQty] = React.useState<string>("");
  const [notes, setNotes] = React.useState<string>("");
  const [reorderFlag, setReorderFlag] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const selected = items.find((i) => i.id === itemId);

  function reset() {
    setItemId("");
    setQty("");
    setNotes("");
    setReorderFlag(false);
  }

  function handleOpenChange(v: boolean) {
    if (!v) reset();
    setOpen(v);
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    const qtyTaken = Number(qty);
    if (!itemId) {
      toast.error("Pick an item to withdraw from.");
      return;
    }
    if (!Number.isFinite(qtyTaken) || qtyTaken <= 0) {
      toast.error("Enter a quantity greater than zero.");
      return;
    }

    startTransition(async () => {
      try {
        const res = await logWithdrawalAction({
          inventoryItemId: itemId,
          qtyTaken,
          notes: notes.trim() || null,
          reorderFlag,
        });
        toast.success(
          `Withdrawal logged${
            res?.remaining != null
              ? ` — ${res.remaining}${selected?.unit ? ` ${selected.unit}` : ""} remaining`
              : ""
          }.`,
        );
        handleOpenChange(false);
        router.refresh();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Failed to log withdrawal.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      {trigger ? (
        <DialogTrigger asChild>{trigger}</DialogTrigger>
      ) : (
        <DialogTrigger asChild>
          <Button variant="outline" size="sm">
            <PackageMinus className="mr-1.5 h-4 w-4" />
            Log Withdrawal
          </Button>
        </DialogTrigger>
      )}
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Log withdrawal</DialogTitle>
          <DialogDescription>
            Record stock taken off the rack. On-hand updates instantly.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={onSubmit} className="grid gap-4">
          <div className="grid gap-2">
            <Label htmlFor="wd-item">Item</Label>
            <Select value={itemId} onValueChange={setItemId}>
              <SelectTrigger id="wd-item">
                <SelectValue placeholder="Select an item…" />
              </SelectTrigger>
              <SelectContent>
                {items.map((i) => (
                  <SelectItem key={i.id} value={i.id}>
                    {i.name}
                    {i.location ? ` · ${i.location}` : ""}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            {selected && (
              <p className="text-[11px] text-muted-foreground">
                On hand: {selected.onHand}
                {selected.unit ? ` ${selected.unit}` : ""}
              </p>
            )}
          </div>

          <div className="grid gap-2">
            <Label htmlFor="wd-qty">Quantity taken</Label>
            <Input
              id="wd-qty"
              type="number"
              min={1}
              step="any"
              required
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="e.g. 2"
            />
          </div>

          <div className="grid gap-2">
            <Label htmlFor="wd-notes">Notes</Label>
            <Textarea
              id="wd-notes"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Optional — purpose, batch, who took it…"
            />
          </div>

          <div className="flex items-center justify-between rounded-lg border bg-card/40 px-3 py-2.5">
            <div>
              <Label htmlFor="wd-reorder" className="cursor-pointer">
                Mark for reorder
              </Label>
              <p className="mt-0.5 text-[11px] text-muted-foreground">
                Flag this item to be restocked.
              </p>
            </div>
            <Switch
              id="wd-reorder"
              checked={reorderFlag}
              onCheckedChange={setReorderFlag}
            />
          </div>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => handleOpenChange(false)}
              disabled={pending}
            >
              Cancel
            </Button>
            <Button type="submit" disabled={pending}>
              {pending ? "Logging…" : "Log withdrawal"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
