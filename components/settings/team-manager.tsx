"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select, SelectContent, SelectItem, SelectTrigger, SelectValue,
} from "@/components/ui/select";
import {
  Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { initials } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/auth/rbac";
import {
  setUserRoleAction, setUserDepartmentAction, setUserActiveAction, addTeammateAction,
} from "@/app/(app)/settings/actions";

type Member = {
  id: string; name: string; email: string | null; role: Role;
  departmentId: string | null; departmentName: string | null; active: boolean;
};
type Dept = { id: string; name: string };

const ROLE_OPTIONS: Role[] = ["admin", "manager", "procurement", "inventory", "finance", "member"];
const NONE = "__none__";

export function TeamManager({
  members, departments, currentUserId, allowedDomain,
}: {
  members: Member[]; departments: Dept[]; currentUserId: string; allowedDomain: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  function run(fn: () => Promise<{ ok: boolean; error?: string }>, ok: string) {
    startTransition(async () => {
      const res = await fn();
      if (res.ok) {
        toast.success(ok);
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not update.");
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <p className="text-xs text-muted-foreground">
          Set each person's role and department. People sign in with their{" "}
          {allowedDomain ? `@${allowedDomain} ` : ""}account; you assign access here.
        </p>
        <AddTeammate departments={departments} allowedDomain={allowedDomain} onDone={() => router.refresh()} />
      </div>

      <div className="overflow-hidden rounded-lg border">
        <table className="w-full text-sm">
          <thead className="border-b bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left font-medium">Member</th>
              <th className="px-3 py-2 text-left font-medium">Role</th>
              <th className="px-3 py-2 text-left font-medium">Department</th>
              <th className="px-3 py-2 text-left font-medium">Active</th>
            </tr>
          </thead>
          <tbody>
            {members.map((m) => {
              const self = m.id === currentUserId;
              return (
                <tr key={m.id} className="border-b last:border-0">
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <Avatar className="h-7 w-7"><AvatarFallback className="text-[10px]">{initials(m.name)}</AvatarFallback></Avatar>
                      <div className="leading-tight">
                        <div className="font-medium">{m.name}{self && <span className="ml-1 text-[10px] text-muted-foreground">(you)</span>}</div>
                        <div className="text-[11px] text-muted-foreground">{m.email ?? "—"}</div>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <Select
                      value={m.role}
                      disabled={self || pending}
                      onValueChange={(v) => run(() => setUserRoleAction(m.id, v), "Role updated")}
                    >
                      <SelectTrigger className="h-8 w-[140px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {ROLE_OPTIONS.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Select
                      value={m.departmentId ?? NONE}
                      disabled={pending}
                      onValueChange={(v) => run(() => setUserDepartmentAction(m.id, v === NONE ? null : v), "Department updated")}
                    >
                      <SelectTrigger className="h-8 w-[160px]"><SelectValue placeholder="—" /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value={NONE}>— None —</SelectItem>
                        {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                      </SelectContent>
                    </Select>
                  </td>
                  <td className="px-3 py-2">
                    <Switch
                      checked={m.active}
                      disabled={self || pending}
                      onCheckedChange={(v) => run(() => setUserActiveAction(m.id, v), v ? "Activated" : "Deactivated")}
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function AddTeammate({ departments, allowedDomain, onDone }: { departments: Dept[]; allowedDomain: string; onDone: () => void }) {
  const [open, setOpen] = React.useState(false);
  const [email, setEmail] = React.useState("");
  const [name, setName] = React.useState("");
  const [role, setRole] = React.useState<Role>("member");
  const [dept, setDept] = React.useState(NONE);
  const [pending, startTransition] = React.useTransition();

  function submit() {
    startTransition(async () => {
      const res = await addTeammateAction({ email, name: name || null, role, departmentId: dept === NONE ? null : dept });
      if (res.ok) {
        toast.success("Teammate added. They'll get this role when they sign in.");
        setOpen(false); setEmail(""); setName(""); setRole("member"); setDept(NONE);
        onDone();
      } else {
        toast.error(res.error ?? "Could not add teammate.");
      }
    });
  }

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button size="sm" variant="outline"><UserPlus className="h-4 w-4" /> Add teammate</Button>
      </DialogTrigger>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle>Add a teammate</DialogTitle>
          <DialogDescription>
            Pre-assign a role by email{allowedDomain ? ` (must be @${allowedDomain})` : ""}. They get this role the first time they sign in.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Email</Label>
            <Input type="email" placeholder={allowedDomain ? `person@${allowedDomain}` : "person@company.com"} value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="grid gap-1.5">
            <Label className="text-xs text-muted-foreground">Name (optional)</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} placeholder="Full name" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">Role</Label>
              <Select value={role} onValueChange={(v) => setRole(v as Role)}>
                <SelectTrigger><SelectValue /></SelectTrigger>
                <SelectContent>{ROLE_OPTIONS.map((r) => <SelectItem key={r} value={r}>{ROLE_LABELS[r]}</SelectItem>)}</SelectContent>
              </Select>
            </div>
            <div className="grid gap-1.5">
              <Label className="text-xs text-muted-foreground">Department</Label>
              <Select value={dept} onValueChange={setDept}>
                <SelectTrigger><SelectValue placeholder="—" /></SelectTrigger>
                <SelectContent>
                  <SelectItem value={NONE}>— None —</SelectItem>
                  {departments.map((d) => <SelectItem key={d.id} value={d.id}>{d.name}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
        <DialogFooter>
          <Button onClick={submit} disabled={pending || !email.trim()}>{pending ? "Adding…" : "Add teammate"}</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
