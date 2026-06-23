"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Mail, Plus, Trash2, Bell, Send, Clock } from "lucide-react";
import { cn } from "@/lib/utils";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
import {
  addRecipientAction,
  removeRecipientAction,
  toggleRecipientAction,
} from "@/app/(app)/settings/actions";

export type RecipientRow = {
  id: string;
  email: string;
  label: string | null;
  active: boolean;
};

export type NotificationLogRow = {
  id: string;
  type: string;
  subject: string;
  sentAt: Date | string;
  delivered: boolean;
};

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const TYPE_LABELS: Record<string, string> = {
  request_delayed: "Delayed request",
  order_not_ordered: "Draft order",
  reorder_point: "Reorder point",
};

function formatSentAt(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function NotificationRecipients({
  recipients,
  recent,
  emailConfigured,
}: {
  recipients: RecipientRow[];
  recent: NotificationLogRow[];
  emailConfigured: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  const [busyId, setBusyId] = React.useState<string | null>(null);

  const [email, setEmail] = React.useState("");
  const [label, setLabel] = React.useState("");

  function onAdd(e: React.FormEvent) {
    e.preventDefault();
    const clean = email.trim().toLowerCase();
    if (!clean || !EMAIL_RE.test(clean)) {
      toast.error("Enter a valid email address.");
      return;
    }
    startTransition(async () => {
      const res = await addRecipientAction(clean, label.trim() || null);
      if (res.ok) {
        toast.success("Recipient added.");
        setEmail("");
        setLabel("");
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not add recipient.");
      }
    });
  }

  function onToggle(r: RecipientRow, next: boolean) {
    setBusyId(r.id);
    startTransition(async () => {
      const res = await toggleRecipientAction(r.id, next);
      setBusyId(null);
      if (res.ok) {
        toast.success(next ? "Recipient enabled." : "Recipient paused.");
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not update recipient.");
      }
    });
  }

  function onRemove(r: RecipientRow) {
    setBusyId(r.id);
    startTransition(async () => {
      const res = await removeRecipientAction(r.id);
      setBusyId(null);
      if (res.ok) {
        toast.success(`Removed ${r.email}.`);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not remove recipient.");
      }
    });
  }

  return (
    <div className="space-y-5">
      {/* Status note */}
      <div
        className={cn(
          "flex items-start gap-2 rounded-lg border p-3 text-xs leading-relaxed",
          emailConfigured
            ? "bg-success/10 text-success"
            : "bg-warning/10 text-warning",
        )}
      >
        <Mail className="mt-0.5 h-4 w-4 shrink-0" />
        <p>
          {emailConfigured ? (
            <>
              <span className="font-medium">Email is configured.</span> Active
              recipients below receive the digest over your SMTP server.
            </>
          ) : (
            <>
              <span className="font-medium">Email is not configured.</span>{" "}
              Notifications are logged in-app until you set SMTP_HOST, SMTP_USER
              and SMTP_PASS in .env.local — then they start delivering to active
              recipients.
            </>
          )}
        </p>
      </div>

      {/* Triggers explainer */}
      <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
        <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0" />
        Emails fire for delayed purchase requests, draft orders not yet ordered,
        and items reaching their reorder point.
      </p>

      {/* Recipients list */}
      {recipients.length === 0 ? (
        <EmptyState
          icon={<Mail className="h-6 w-6" />}
          title="No recipients yet"
          description="Add an email below to start receiving notification digests."
        />
      ) : (
        <ul className="divide-y rounded-xl border">
          {recipients.map((r) => (
            <li key={r.id} className="flex items-center gap-3 px-4 py-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{r.email}</span>
                  {r.label && (
                    <Badge variant="muted" className="text-[10px]">
                      {r.label}
                    </Badge>
                  )}
                  {!r.active && (
                    <Badge variant="outline" className="text-[10px]">
                      Paused
                    </Badge>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {r.active ? "Receiving digests" : "Not receiving digests"}
                </p>
              </div>
              <Switch
                checked={r.active}
                onCheckedChange={(v) => onToggle(r, v)}
                disabled={pending && busyId === r.id}
                aria-label={`Toggle digests for ${r.email}`}
              />
              <Button
                size="icon"
                variant="ghost"
                className="h-8 w-8 text-muted-foreground hover:text-destructive"
                onClick={() => onRemove(r)}
                disabled={pending && busyId === r.id}
                aria-label={`Remove ${r.email}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}

      {/* Add form */}
      <form
        onSubmit={onAdd}
        className="flex flex-col gap-3 rounded-xl border bg-card/40 p-4 sm:flex-row sm:items-end"
      >
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="recipient-email">Email</Label>
          <Input
            id="recipient-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="ops@adsys.in"
            spellCheck={false}
          />
        </div>
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="recipient-label">Label (optional)</Label>
          <Input
            id="recipient-label"
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Ops inbox"
          />
        </div>
        <Button type="submit" disabled={pending}>
          <Plus className="mr-1.5 h-4 w-4" />
          Add recipient
        </Button>
      </form>

      {/* Recent notifications */}
      <div className="space-y-2">
        <div className="flex items-center gap-2">
          <Send className="h-4 w-4 text-muted-foreground" />
          <h4 className="text-sm font-medium">Recent notifications</h4>
        </div>
        {recent.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-card/30 px-4 py-6 text-center text-xs text-muted-foreground">
            Nothing has fired yet. When a condition is met, the digest shows up
            here.
          </p>
        ) : (
          <ul className="divide-y rounded-xl border">
            {recent.map((n) => (
              <li
                key={n.id}
                className="flex items-center gap-3 px-4 py-2.5 text-sm"
              >
                <Badge variant="muted" className="shrink-0 text-[10px]">
                  {TYPE_LABELS[n.type] ?? n.type}
                </Badge>
                <span className="min-w-0 flex-1 truncate text-muted-foreground">
                  {n.subject}
                </span>
                <Badge
                  variant={n.delivered ? "success" : "warning"}
                  className="shrink-0 text-[10px]"
                >
                  {n.delivered ? "Delivered" : "Logged"}
                </Badge>
                <span className="hidden shrink-0 items-center gap-1 text-xs text-muted-foreground sm:flex">
                  <Clock className="h-3 w-3" />
                  {formatSentAt(n.sentAt)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
