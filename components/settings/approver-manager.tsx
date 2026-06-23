"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ShieldCheck, Info } from "lucide-react";
import { Switch } from "@/components/ui/switch";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { EmptyState } from "@/components/shared/empty-state";
import { initials } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/auth/rbac";
import { setApproverAction } from "@/app/(app)/settings/actions";

export type ApproverRow = {
  id: string;
  name: string;
  role: Role;
  canApprove: boolean;
};

export function ApproverManager({ members }: { members: ApproverRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();
  // Track which row is mid-flight so only that switch is disabled.
  const [busyId, setBusyId] = React.useState<string | null>(null);

  function toggle(m: ApproverRow, next: boolean) {
    setBusyId(m.id);
    startTransition(async () => {
      const res = await setApproverAction(m.id, next);
      setBusyId(null);
      if (res.ok) {
        toast.success(
          next
            ? `${m.name} can now approve orders.`
            : `Removed approval access for ${m.name}.`,
        );
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not update approval access.");
      }
    });
  }

  const grantedCount = members.filter((m) => m.canApprove).length;

  return (
    <div className="space-y-4">
      <div className="flex items-start gap-2 rounded-lg border bg-accent/30 p-3 text-foreground">
        <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
        <p className="text-xs leading-relaxed text-muted-foreground">
          <span className="font-medium text-foreground">
            People with approval access
          </span>{" "}
          see the Approvals tab and can approve purchase orders. As the admin,
          you manage who has it here.
        </p>
      </div>

      {members.length === 0 ? (
        <EmptyState
          icon={<ShieldCheck className="h-6 w-6" />}
          title="No team members yet"
          description="Once people are added to the team you can grant them order-approval access here."
        />
      ) : (
        <ul className="divide-y rounded-xl border">
          {members.map((m) => (
            <li
              key={m.id}
              className="flex items-center gap-3 px-4 py-3"
            >
              <Avatar className="h-8 w-8">
                <AvatarFallback>{initials(m.name)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2">
                  <span className="truncate text-sm font-medium">{m.name}</span>
                  <Badge variant="muted" className="text-[10px]">
                    {ROLE_LABELS[m.role] ?? m.role}
                  </Badge>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {m.canApprove
                    ? "Can approve orders"
                    : "Cannot approve orders"}
                </p>
              </div>
              <Switch
                checked={m.canApprove}
                onCheckedChange={(v) => toggle(m, v)}
                disabled={pending && busyId === m.id}
                aria-label={`Toggle approval access for ${m.name}`}
              />
            </li>
          ))}
        </ul>
      )}

      <p className="flex items-center gap-1.5 text-xs text-muted-foreground">
        <Info className="h-3.5 w-3.5" />
        {grantedCount} of {members.length}{" "}
        {members.length === 1 ? "member has" : "members have"} approval access.
      </p>
    </div>
  );
}
