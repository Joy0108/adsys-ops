"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Receipt } from "lucide-react";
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
import { addExpenseAction } from "@/app/(app)/finance/actions";
import {
  DepartmentPicker,
  type DepartmentOption,
} from "@/components/finance/department-picker";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function ExpenseDialog({
  departments,
  trigger,
}: {
  departments: DepartmentOption[];
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const [description, setDescription] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [expenseDate, setExpenseDate] = React.useState(today());
  const [departmentIds, setDepartmentIds] = React.useState<string[]>([]);
  const [note, setNote] = React.useState("");

  function reset() {
    setDescription("");
    setAmount("");
    setExpenseDate(today());
    setDepartmentIds([]);
    setNote("");
  }

  function submit() {
    if (!description.trim()) {
      toast.error("A description is required.");
      return;
    }
    const parsed = Number(amount);
    if (!amount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      toast.error("Enter an amount greater than zero.");
      return;
    }
    if (!expenseDate) {
      toast.error("A date is required.");
      return;
    }

    startTransition(async () => {
      const res = await addExpenseAction({
        description,
        amount: parsed,
        expenseDate,
        departmentIds,
        note,
      });
      if (res.ok) {
        toast.success("Expense recorded.");
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not record expense.");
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
          <Button size="sm" variant="outline">
            <Receipt className="mr-1.5 h-4 w-4" />
            Add expense
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add expense</DialogTitle>
          <DialogDescription>
            Record a direct operating expense and split it across one or more
            departments. This lowers your net balance.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="e-desc">Description</Label>
            <Input
              id="e-desc"
              placeholder="e.g. Courier charges, lab consumables…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="e-amount">Amount (₹)</Label>
              <Input
                id="e-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="5000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="e-date">Date</Label>
              <Input
                id="e-date"
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label>Departments</Label>
            <DepartmentPicker
              options={departments}
              value={departmentIds}
              onChange={setDepartmentIds}
            />
            <p className="text-[11px] text-muted-foreground">
              The amount is split equally across the selected departments.
            </p>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="e-note">Note</Label>
            <Textarea
              id="e-note"
              placeholder="Optional context…"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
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
            {pending ? "Saving…" : "Add expense"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
