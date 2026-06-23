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
import { Switch } from "@/components/ui/switch";
import { createGrantAction } from "@/app/(app)/grants/actions";

function today(): string {
  return new Date().toISOString().slice(0, 10);
}

export function GrantDialog({ trigger }: { trigger?: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const [name, setName] = React.useState("");
  const [provider, setProvider] = React.useState("");
  const [value, setValue] = React.useState("");
  const [receivedDate, setReceivedDate] = React.useState(today());
  const [reflectInBalance, setReflectInBalance] = React.useState(false);
  const [note, setNote] = React.useState("");

  function reset() {
    setName("");
    setProvider("");
    setValue("");
    setReceivedDate(today());
    setReflectInBalance(false);
    setNote("");
  }

  function submit() {
    if (!name.trim()) {
      toast.error("A grant name is required.");
      return;
    }
    const parsed = Number(value);
    if (!value.trim() || !Number.isFinite(parsed) || parsed <= 0) {
      toast.error("Enter a value greater than zero.");
      return;
    }

    startTransition(async () => {
      const res = await createGrantAction({
        name,
        provider,
        value: parsed,
        receivedDate,
        reflectInBalance,
        note,
      });
      if (res.ok) {
        toast.success(
          reflectInBalance
            ? "Grant added and reflected in your balance."
            : "Grant added (tracked here only).",
        );
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not add grant.");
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
            Add grant
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Add grant</DialogTitle>
          <DialogDescription>
            Record grant funding. Optionally let it raise your Finance net
            balance.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="g-name">Grant name</Label>
            <Input
              id="g-name"
              placeholder="e.g. BIRAC BIG grant"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="g-provider">Provider</Label>
              <Input
                id="g-provider"
                placeholder="e.g. BIRAC"
                value={provider}
                onChange={(e) => setProvider(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="g-value">Value (₹)</Label>
              <Input
                id="g-value"
                type="number"
                inputMode="decimal"
                min="0"
                step="0.01"
                placeholder="500000"
                value={value}
                onChange={(e) => setValue(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="g-date">Received date</Label>
            <Input
              id="g-date"
              type="date"
              value={receivedDate}
              onChange={(e) => setReceivedDate(e.target.value)}
            />
          </div>

          <div className="flex items-start justify-between gap-3 rounded-lg border bg-muted/30 p-3">
            <div className="space-y-0.5">
              <Label htmlFor="g-reflect" className="text-sm">
                Reflect in current balance
              </Label>
              <p className="text-[11px] text-muted-foreground">
                Adds a funds entry so this grant raises your Finance net
                balance. Leave off to track it here only.
              </p>
            </div>
            <Switch
              id="g-reflect"
              checked={reflectInBalance}
              onCheckedChange={setReflectInBalance}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="g-note">Note</Label>
            <Textarea
              id="g-note"
              placeholder="e.g. Milestone 1 disbursement, conditions…"
              rows={2}
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>
        </div>

        <DialogFooter>
          <Button variant="outline" onClick={() => setOpen(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={submit} disabled={pending}>
            {pending ? "Adding…" : "Add grant"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
