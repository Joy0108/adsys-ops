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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { formatINR } from "@/lib/utils";
import { createReimbursementAction } from "@/app/(app)/grants/actions";

export type ReimbursableTxn = {
  sourceType: "order_payment" | "expense";
  sourceId: string;
  amount: number;
  date: string;
  label: string;
};

export type ProviderRow = { id: string; name: string; notes: string | null };

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

// A stable key for a transaction (sourceType:sourceId) used by the Select.
function txnKey(t: ReimbursableTxn): string {
  return `${t.sourceType}:${t.sourceId}`;
}

export function ReimbursementDialog({
  transactions,
  providers,
  trigger,
}: {
  transactions: ReimbursableTxn[];
  providers: ProviderRow[];
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const [txn, setTxn] = React.useState("");
  const [amount, setAmount] = React.useState("");
  const [receivedDate, setReceivedDate] = React.useState(today());
  const [providerId, setProviderId] = React.useState("");
  const [note, setNote] = React.useState("");

  const selected = React.useMemo(
    () => transactions.find((t) => txnKey(t) === txn),
    [transactions, txn],
  );

  function reset() {
    setTxn("");
    setAmount("");
    setReceivedDate(today());
    setProviderId("");
    setNote("");
  }

  // Default the amount to the transaction amount when one is chosen.
  function onPickTxn(key: string) {
    setTxn(key);
    const t = transactions.find((x) => txnKey(x) === key);
    if (t) setAmount(String(t.amount));
  }

  function submit() {
    if (!selected) {
      toast.error("Select a transaction to reimburse.");
      return;
    }
    if (!providerId) {
      toast.error("Select a provider.");
      return;
    }
    const parsed = Number(amount);
    if (!amount.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      toast.error("Enter an amount greater than zero.");
      return;
    }

    startTransition(async () => {
      const res = await createReimbursementAction({
        providerId,
        sourceType: selected.sourceType,
        sourceId: selected.sourceId,
        sourceLabel: selected.label,
        amount: parsed,
        receivedDate,
        note,
      });
      if (res.ok) {
        toast.success("Reimbursement associated.");
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not save reimbursement.");
      }
    });
  }

  const noProviders = providers.length === 0;
  const noTransactions = transactions.length === 0;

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
            Associate reimbursement
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Associate reimbursement</DialogTitle>
          <DialogDescription>
            Link a payment or expense to the provider that reimbursed it.
          </DialogDescription>
        </DialogHeader>

        {noProviders ? (
          <p className="py-4 text-sm text-muted-foreground">
            Add a provider first, then associate reimbursements against it.
          </p>
        ) : noTransactions ? (
          <p className="py-4 text-sm text-muted-foreground">
            No reimbursable transactions yet. Record order payments or expenses
            first.
          </p>
        ) : (
          <div className="grid gap-4 py-2">
            <div className="grid gap-1.5">
              <Label htmlFor="r-txn">Transaction</Label>
              <Select value={txn} onValueChange={onPickTxn}>
                <SelectTrigger id="r-txn">
                  <SelectValue placeholder="Select a payment or expense" />
                </SelectTrigger>
                <SelectContent className="max-w-[var(--radix-select-trigger-width)]">
                  {transactions.map((t) => (
                    <SelectItem key={txnKey(t)} value={txnKey(t)}>
                      <span className="block truncate">
                        {t.label} · {formatINR(t.amount)}
                        {t.date ? ` · ${t.date}` : ""}
                      </span>
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="r-amount">Reimbursed (₹)</Label>
                <Input
                  id="r-amount"
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="0.01"
                  placeholder="0"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="r-date">Received date</Label>
                <Input
                  id="r-date"
                  type="date"
                  value={receivedDate}
                  onChange={(e) => setReceivedDate(e.target.value)}
                />
              </div>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="r-provider">Provider</Label>
              <Select value={providerId} onValueChange={setProviderId}>
                <SelectTrigger id="r-provider">
                  <SelectValue placeholder="Select a provider" />
                </SelectTrigger>
                <SelectContent>
                  {providers.map((p) => (
                    <SelectItem key={p.id} value={p.id}>
                      {p.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="r-note">Note</Label>
              <Textarea
                id="r-note"
                placeholder="e.g. reference number, partial reimbursement…"
                rows={2}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
          </div>
        )}

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button
            onClick={submit}
            disabled={pending || noProviders || noTransactions}
          >
            {pending ? "Saving…" : "Associate"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
