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
import { createVendorAction } from "@/app/(app)/procurement/actions";

export function VendorDialog({ trigger }: { trigger?: React.ReactNode }) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const [name, setName] = React.useState("");
  const [contactPerson, setContactPerson] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [city, setCity] = React.useState("");
  const [paymentTerms, setPaymentTerms] = React.useState("");
  const [leadTime, setLeadTime] = React.useState("");
  const [notes, setNotes] = React.useState("");

  function reset() {
    setName("");
    setContactPerson("");
    setPhone("");
    setEmail("");
    setCity("");
    setPaymentTerms("");
    setLeadTime("");
    setNotes("");
  }

  function submit() {
    if (!name.trim()) {
      toast.error("Vendor name is required.");
      return;
    }
    const parsedLead = leadTime.trim() === "" ? null : Number(leadTime);
    if (parsedLead != null && Number.isNaN(parsedLead)) {
      toast.error("Lead time must be a number of days.");
      return;
    }

    startTransition(async () => {
      const res = await createVendorAction({
        name,
        contactPerson,
        phone,
        email,
        city,
        defaultPaymentTerms: paymentTerms,
        leadTimeDays: parsedLead,
        notes,
      });
      if (res.ok) {
        toast.success("Vendor added.");
        reset();
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not add vendor.");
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
            New Vendor
          </Button>
        )}
      </DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>New vendor</DialogTitle>
          <DialogDescription>
            Add a supplier so it can be picked on orders.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-4 py-2">
          <div className="grid gap-1.5">
            <Label htmlFor="v-name">Vendor name</Label>
            <Input
              id="v-name"
              placeholder="e.g. BioMed Supplies Pvt Ltd"
              value={name}
              onChange={(e) => setName(e.target.value)}
              autoFocus
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="v-contact">Contact person</Label>
              <Input
                id="v-contact"
                placeholder="Name"
                value={contactPerson}
                onChange={(e) => setContactPerson(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="v-city">City</Label>
              <Input
                id="v-city"
                placeholder="City"
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="v-phone">Phone</Label>
              <Input
                id="v-phone"
                placeholder="+91…"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="v-email">Email</Label>
              <Input
                id="v-email"
                type="email"
                placeholder="orders@vendor.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label htmlFor="v-terms">Default payment terms</Label>
              <Input
                id="v-terms"
                placeholder="e.g. Net 30"
                value={paymentTerms}
                onChange={(e) => setPaymentTerms(e.target.value)}
              />
            </div>
            <div className="grid gap-1.5">
              <Label htmlFor="v-lead">Lead time (days)</Label>
              <Input
                id="v-lead"
                type="number"
                inputMode="numeric"
                placeholder="7"
                value={leadTime}
                onChange={(e) => setLeadTime(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="v-notes">Notes</Label>
            <Textarea
              id="v-notes"
              placeholder="Anything worth remembering about this vendor…"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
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
            {pending ? "Adding…" : "Add vendor"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
