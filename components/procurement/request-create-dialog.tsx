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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { createRequestAction } from "@/app/(app)/procurement/actions";

type DeptOption = { id: string; name: string };

const URGENCY_OPTIONS = [
  { value: "low", label: "Low" },
  { value: "normal", label: "Normal" },
  { value: "high", label: "High" },
  { value: "critical", label: "Critical" },
];

export function RequestCreateDialog({
  departments,
  defaultOpen = false,
  trigger,
}: {
  departments: DeptOption[];
  defaultOpen?: boolean;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(defaultOpen);
  const [pending, startTransition] = React.useTransition();

  const [itemText, setItemText] = React.useState("");
  const [qty, setQty] = React.useState("");
  const [unit, setUnit] = React.useState("");
  const [departmentId, setDepartmentId] = React.useState<string>("");
  const [urgency, setUrgency] = React.useState("normal");
  const [purpose, setPurpose] = React.useState("");

  function reset() {
    setItemText("");
    setQty("");
    setUnit("");
    setDepartmentId("");
    setUrgency("normal");
    setPurpose("");
  }

  function submit() {
    if (!itemText.trim()) {
      toast.error("Please enter the item you need.");
      return;
    }
    const parsedQty = qty.trim() === "" ? null : Number(qty);
    if (parsedQty != null && Number.isNaN(parsedQty)) {
      toast.error("Quantity must be a number.");
      return;
    }

    startTransition(async () => {
      const res = await createRequestAction({
        itemText,
        qty: parsedQty,
        unit,
        purpose,
        departmentId: departmentId || null,
        urgency,
      });
      if (res.ok) {
        toast.success("Purchase request created.");
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not create request.");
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
            New Request
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New purchase request</DialogTitle>
          <DialogDescription>
            Raise a request for review and approval. It enters the pipeline at
            “Requested”.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="pr-item">Item</Label>
            <Input
              id="pr-item"
              placeholder="e.g. Nitrile gloves (M), powder-free"
              value={itemText}
              onChange={(e) => setItemText(e.target.value)}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="pr-qty">Quantity</Label>
              <Input
                id="pr-qty"
                type="number"
                inputMode="decimal"
                placeholder="100"
                value={qty}
                onChange={(e) => setQty(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="pr-unit">Unit</Label>
              <Input
                id="pr-unit"
                placeholder="box, pcs, kit…"
                value={unit}
                onChange={(e) => setUnit(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label>Department</Label>
              <Select
                value={departmentId}
                onValueChange={setDepartmentId}
              >
                <SelectTrigger>
                  <SelectValue placeholder="Select…" />
                </SelectTrigger>
                <SelectContent>
                  {departments.map((d) => (
                    <SelectItem key={d.id} value={d.id}>
                      {d.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Urgency</Label>
              <Select value={urgency} onValueChange={setUrgency}>
                <SelectTrigger>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {URGENCY_OPTIONS.map((u) => (
                    <SelectItem key={u.value} value={u.value}>
                      {u.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="pr-purpose">Purpose / notes</Label>
            <Textarea
              id="pr-purpose"
              placeholder="What is this for? Any specs, vendor preference, deadline…"
              rows={3}
              value={purpose}
              onChange={(e) => setPurpose(e.target.value)}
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
            {pending ? "Creating…" : "Create request"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
