"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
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
import { addFundsAction } from "@/app/(app)/finance/actions";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function AddFundsDialog({ trigger }: { trigger?: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const [amount, setAmount] = React.useState("");
  const [entryDate, setEntryDate] = React.useState(today());
  const [note, setNote] = React.useState("");

  function reset() {
    setAmount("");
    setEntryDate(today());
    setNote("");
  }

  function submit() {
    const parsed = Number(amount);
    if (!amount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      toast.error("Enter an amount greater than zero.");
      return;
    }
    if (!entryDate) {
      toast.error("A date is required.");
      return;
    }

    startTransition(async () => {
      const res = await addFundsAction({
        amount: parsed,
        entryDate,
        note,
      });
      if (res.ok) {
        toast.success("Funds added.");
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not add funds.");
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
            Add funds
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add funds</DialogTitle>
          <DialogDescription>
            Record cash made available to the operation. This raises your net
            balance against payments made.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="f-amount">Amount (₹)</Label>
              <Input
                id="f-amount"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="100000"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                autoFocus
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="f-date">Date</Label>
              <Input
                id="f-date"
                type="date"
                value={entryDate}
                onChange={(e) => setEntryDate(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="f-note">Note</Label>
            <Textarea
              id="f-note"
              placeholder="e.g. Q3 budget allocation, owner top-up…"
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
            {pending ? "Adding…" : "Add funds"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
