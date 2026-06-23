"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { Plus, Trash2, Loader2, Wallet, Pencil, RotateCcw, Check, X } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { formatINR } from "@/lib/utils";
import {
  addOrderPaymentAction,
  deleteOrderPaymentAction,
  listOrderPaymentsAction,
  clearOrderPaymentsAction,
  updateOrderPaymentAction,
} from "@/app/(app)/procurement/actions";

type Payment = {
  id: string;
  paidOn: string;
  amount: string;
  note: string | null;
  createdAt: Date | string;
};

function today() {
  return new Date().toISOString().slice(0, 10);
}

function fmtDate(d: string | null | undefined) {
  if (!d) return "—";
  const parsed = new Date(d);
  if (Number.isNaN(parsed.getTime())) return "—";
  return format(parsed, "dd MMM yyyy");
}

export function OrderPaymentsDialog({
  orderId,
  orderLabel,
  total,
  open,
  onOpenChange,
}: {
  orderId: string;
  orderLabel: string;
  total: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(false);
  const [payments, setPayments] = React.useState<Payment[]>([]);
  const [pending, startTransition] = React.useTransition();

  const [paidOn, setPaidOn] = React.useState(today());
  const [amount, setAmount] = React.useState("");
  const [note, setNote] = React.useState("");

  // edit-an-installment + reset state
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editAmount, setEditAmount] = React.useState("");
  const [editDate, setEditDate] = React.useState(today());
  const [confirmReset, setConfirmReset] = React.useState(false);

  const paid = React.useMemo(
    () => payments.reduce((s, p) => s + Number(p.amount), 0),
    [payments],
  );
  const remaining = Math.max(0, total - paid);
  const pct = total > 0 ? Math.min(100, (paid / total) * 100) : 0;

  const refresh = React.useCallback(async () => {
    setLoading(true);
    const res = await listOrderPaymentsAction(orderId);
    setLoading(false);
    if (res.ok) setPayments(res.payments as Payment[]);
  }, [orderId]);

  React.useEffect(() => {
    if (open) {
      setPaidOn(today());
      setAmount("");
      setNote("");
      setEditingId(null);
      setConfirmReset(false);
      void refresh();
    }
  }, [open, refresh]);

  function addPayment() {
    const amt = Number(amount);
    if (!amount.trim() || Number.isNaN(amt) || amt <= 0) {
      toast.error("Enter a positive payment amount.");
      return;
    }
    if (!paidOn) {
      toast.error("Pick a payment date.");
      return;
    }
    startTransition(async () => {
      const res = await addOrderPaymentAction({
        orderId,
        paidOn,
        amount: amt,
        note: note.trim() || null,
      });
      if (res.ok) {
        toast.success(`Recorded ${formatINR(amt)} payment.`);
        setAmount("");
        setNote("");
        setPaidOn(today());
        await refresh();
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not record payment.");
      }
    });
  }

  function removePayment(p: Payment) {
    startTransition(async () => {
      const res = await deleteOrderPaymentAction(p.id);
      if (res.ok) {
        toast.success("Payment removed.");
        setPayments((prev) => prev.filter((x) => x.id !== p.id));
        router.refresh();
      } else {
        toast.error("Could not remove payment.");
      }
    });
  }

  function startEdit(p: Payment) {
    setEditingId(p.id);
    setEditAmount(String(Number(p.amount)));
    setEditDate((p.paidOn ?? today()).slice(0, 10));
  }

  function saveEdit(p: Payment) {
    const amt = Number(editAmount);
    if (!editAmount.trim() || Number.isNaN(amt) || amt <= 0) {
      toast.error("Enter a positive amount.");
      return;
    }
    startTransition(async () => {
      const res = await updateOrderPaymentAction(p.id, { amount: amt, paidOn: editDate });
      if (res.ok) {
        toast.success("Payment updated.");
        setEditingId(null);
        await refresh();
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not update payment.");
      }
    });
  }

  // Reset to null: wipe every installment so they can be re-entered cleanly.
  function resetAll() {
    startTransition(async () => {
      const res = await clearOrderPaymentsAction(orderId);
      if (res.ok) {
        toast.success(`Reset — cleared ${res.cleared} payment${res.cleared === 1 ? "" : "s"}.`);
        setConfirmReset(false);
        setPayments([]);
        router.refresh();
      } else {
        toast.error("Could not reset payments.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>Payments · {orderLabel}</DialogTitle>
          <DialogDescription>
            Record dated installment payments against this order. Each entry is
            a separate installment.
          </DialogDescription>
        </DialogHeader>

        {/* summary */}
        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border bg-card/40 p-3">
            <div className="text-[11px] text-muted-foreground">Total</div>
            <div className="mt-1 text-lg font-semibold tabular-nums">
              {formatINR(total)}
            </div>
          </div>
          <div className="rounded-lg border bg-card/40 p-3">
            <div className="text-[11px] text-muted-foreground">Paid</div>
            <div className="mt-1 text-lg font-semibold tabular-nums text-success">
              {formatINR(paid)}
            </div>
          </div>
          <div className="rounded-lg border bg-card/40 p-3">
            <div className="text-[11px] text-muted-foreground">Remaining</div>
            <div
              className={
                "mt-1 text-lg font-semibold tabular-nums " +
                (remaining > 0 ? "text-warning" : "text-muted-foreground")
              }
            >
              {formatINR(remaining)}
            </div>
          </div>
        </div>

        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-primary transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>

        <Separator />

        {/* add payment form */}
        <div className="space-y-3">
          <Label className="text-sm font-medium">Add a payment</Label>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pay-date" className="text-xs text-muted-foreground">
                Date
              </Label>
              <Input
                id="pay-date"
                type="date"
                value={paidOn}
                onChange={(e) => setPaidOn(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label
                htmlFor="pay-amount"
                className="text-xs text-muted-foreground"
              >
                Amount (₹)
              </Label>
              <Input
                id="pay-amount"
                type="number"
                inputMode="decimal"
                placeholder="0.00"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
              />
            </div>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="pay-note" className="text-xs text-muted-foreground">
              Note (optional)
            </Label>
            <Input
              id="pay-note"
              placeholder="e.g. UPI ref, advance, final balance…"
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
          <Button onClick={addPayment} disabled={pending} className="w-full">
            {pending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Plus className="mr-1.5 h-4 w-4" />
            )}
            Add payment
          </Button>
        </div>

        <Separator />

        {/* existing payments */}
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <Label className="text-sm font-medium">
              Installments{" "}
              <span className="text-muted-foreground">({payments.length})</span>
            </Label>
            {payments.length > 0 &&
              (confirmReset ? (
                <div className="flex items-center gap-1.5">
                  <span className="text-[11px] text-muted-foreground">Clear all & start over?</span>
                  <Button size="sm" variant="destructive" className="h-7" disabled={pending} onClick={resetAll}>
                    Confirm reset
                  </Button>
                  <Button size="sm" variant="ghost" className="h-7" onClick={() => setConfirmReset(false)}>
                    Cancel
                  </Button>
                </div>
              ) : (
                <Button
                  size="sm"
                  variant="ghost"
                  className="h-7 text-muted-foreground"
                  onClick={() => setConfirmReset(true)}
                >
                  <RotateCcw className="mr-1 h-3.5 w-3.5" />
                  Reset all
                </Button>
              ))}
          </div>
          {loading ? (
            <div className="flex items-center justify-center py-6 text-muted-foreground">
              <Loader2 className="h-4 w-4 animate-spin" />
            </div>
          ) : payments.length === 0 ? (
            <div className="flex flex-col items-center gap-1 rounded-lg border border-dashed bg-card/30 py-8 text-center">
              <Wallet className="h-6 w-6 text-muted-foreground" />
              <p className="text-xs text-muted-foreground">
                No payments recorded yet.
              </p>
            </div>
          ) : (
            <div className="space-y-1.5">
              {payments.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center gap-2 rounded-md border bg-card/40 px-3 py-2"
                >
                  {editingId === p.id ? (
                    <>
                      <Input
                        type="date"
                        value={editDate}
                        onChange={(e) => setEditDate(e.target.value)}
                        className="h-8 w-[140px]"
                      />
                      <Input
                        type="number"
                        inputMode="decimal"
                        value={editAmount}
                        onChange={(e) => setEditAmount(e.target.value)}
                        placeholder="Amount"
                        className="h-8 flex-1"
                      />
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-success"
                        disabled={pending}
                        onClick={() => saveEdit(p)}
                        aria-label="Save payment"
                      >
                        <Check className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-muted-foreground"
                        onClick={() => setEditingId(null)}
                        aria-label="Cancel edit"
                      >
                        <X className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  ) : (
                    <>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-medium tabular-nums">
                            {formatINR(Number(p.amount))}
                          </span>
                          <span className="text-xs text-muted-foreground">
                            {fmtDate(p.paidOn)}
                          </span>
                        </div>
                        {p.note && (
                          <p className="truncate text-xs text-muted-foreground">
                            {p.note}
                          </p>
                        )}
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-foreground"
                        disabled={pending}
                        onClick={() => startEdit(p)}
                        aria-label="Edit payment"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                        disabled={pending}
                        onClick={() => removePayment(p)}
                        aria-label="Delete payment"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
