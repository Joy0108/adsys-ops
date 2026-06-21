"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Pencil } from "lucide-react";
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
import {
  createVendorAction,
  updateVendorAction,
} from "@/app/(app)/vendors/actions";

export type VendorFormValues = {
  id?: string;
  name?: string | null;
  status?: string | null;
  rating?: number | null;
  contactPerson?: string | null;
  phone?: string | null;
  email?: string | null;
  city?: string | null;
  defaultPaymentTerms?: string | null;
  leadTimeDays?: number | null;
  onboardedOn?: string | null;
  certifications?: string | null;
  notes?: string | null;
};

const STATUS_OPTIONS = [
  { value: "active", label: "Active" },
  { value: "onboarding", label: "Onboarding" },
  { value: "inactive", label: "Inactive" },
];

export function VendorDialog({
  mode,
  vendor,
  trigger,
}: {
  mode: "create" | "edit";
  vendor?: VendorFormValues | null;
  trigger?: React.ReactNode;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [pending, startTransition] = React.useTransition();

  const [name, setName] = React.useState("");
  const [status, setStatus] = React.useState("active");
  const [rating, setRating] = React.useState("none");
  const [contactPerson, setContactPerson] = React.useState("");
  const [phone, setPhone] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [city, setCity] = React.useState("");
  const [paymentTerms, setPaymentTerms] = React.useState("");
  const [leadTime, setLeadTime] = React.useState("");
  const [onboardedOn, setOnboardedOn] = React.useState("");
  const [certifications, setCertifications] = React.useState("");
  const [notes, setNotes] = React.useState("");

  const hydrate = React.useCallback(() => {
    setName(vendor?.name ?? "");
    setStatus(vendor?.status ?? "active");
    setRating(vendor?.rating != null ? String(vendor.rating) : "none");
    setContactPerson(vendor?.contactPerson ?? "");
    setPhone(vendor?.phone ?? "");
    setEmail(vendor?.email ?? "");
    setCity(vendor?.city ?? "");
    setPaymentTerms(vendor?.defaultPaymentTerms ?? "");
    setLeadTime(vendor?.leadTimeDays != null ? String(vendor.leadTimeDays) : "");
    setOnboardedOn(vendor?.onboardedOn ?? "");
    setCertifications(vendor?.certifications ?? "");
    setNotes(vendor?.notes ?? "");
  }, [vendor]);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next) hydrate();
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

    const payload = {
      name,
      status,
      rating: rating === "none" ? null : Number(rating),
      contactPerson,
      phone,
      email,
      city,
      defaultPaymentTerms: paymentTerms,
      leadTimeDays: parsedLead,
      onboardedOn: onboardedOn || null,
      certifications,
      notes,
    };

    startTransition(async () => {
      const res =
        mode === "edit" && vendor?.id
          ? await updateVendorAction(vendor.id, payload)
          : await createVendorAction(payload);
      if (res.ok) {
        toast.success(mode === "edit" ? "Vendor updated." : "Vendor added.");
        setOpen(false);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not save vendor.");
      }
    });
  }

  const defaultTrigger =
    mode === "edit" ? (
      <Button size="sm" variant="outline">
        <Pencil className="mr-1.5 h-4 w-4" />
        Edit
      </Button>
    ) : (
      <Button size="sm">
        <Plus className="mr-1.5 h-4 w-4" />
        New Vendor
      </Button>
    );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogTrigger asChild>{trigger ?? defaultTrigger}</DialogTrigger>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>
            {mode === "edit" ? "Edit vendor" : "New vendor"}
          </DialogTitle>
          <DialogDescription>
            {mode === "edit"
              ? "Update supplier details, terms and certifications."
              : "Add a supplier so it can be picked on orders."}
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
              <Label>Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger>
                  <SelectValue placeholder="Status" />
                </SelectTrigger>
                <SelectContent>
                  {STATUS_OPTIONS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label>Rating</Label>
              <Select value={rating} onValueChange={setRating}>
                <SelectTrigger>
                  <SelectValue placeholder="Not rated" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Not rated</SelectItem>
                  {[1, 2, 3, 4, 5].map((n) => (
                    <SelectItem key={n} value={String(n)}>
                      {"★".repeat(n)} {n}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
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
            <Label htmlFor="v-onboarded">Onboarded on</Label>
            <Input
              id="v-onboarded"
              type="date"
              value={onboardedOn}
              onChange={(e) => setOnboardedOn(e.target.value)}
            />
          </div>

          <div className="grid gap-1.5">
            <Label htmlFor="v-certs">Certifications</Label>
            <Textarea
              id="v-certs"
              placeholder="ISO 9001, CE, GMP…"
              rows={2}
              value={certifications}
              onChange={(e) => setCertifications(e.target.value)}
            />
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
            {pending
              ? "Saving…"
              : mode === "edit"
                ? "Save changes"
                : "Add vendor"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
