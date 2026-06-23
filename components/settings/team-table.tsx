import * as React from "react";
import { Users } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Table,
  TableHeader,
  TableBody,
  TableRow,
  TableHead,
  TableCell,
} from "@/components/ui/table";
import { EmptyState } from "@/components/shared/empty-state";
import { initials } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/auth/rbac";

export type TeamMember = {
  id: string;
  name: string;
  email: string | null;
  role: Role;
  departmentName: string | null;
};

const ROLE_VARIANT: Record<
  Role,
  "default" | "secondary" | "info" | "warning" | "success" | "muted"
> = {
  admin: "default",
  manager: "info",
  procurement: "warning",
  inventory: "success",
  finance: "secondary",
  member: "muted",
};

export function TeamTable({
  members,
  currentUserId,
}: {
  members: TeamMember[];
  currentUserId?: string;
}) {
  if (members.length === 0) {
    return (
      <EmptyState
        icon={<Users className="h-6 w-6" />}
        title="No team members yet"
        description="Users are provisioned via the database seed. Add rows to the users table to populate this list."
      />
    );
  }

  return (
    <div className="space-y-3">
      <div className="rounded-xl border">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>Member</TableHead>
              <TableHead>Email</TableHead>
              <TableHead>Role</TableHead>
              <TableHead>Department</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {members.map((m) => (
              <TableRow key={m.id}>
                <TableCell>
                  <div className="flex items-center gap-3">
                    <Avatar className="h-8 w-8">
                      <AvatarFallback>{initials(m.name)}</AvatarFallback>
                    </Avatar>
                    <div className="flex items-center gap-2">
                      <span className="font-medium">{m.name}</span>
                      {m.id === currentUserId && (
                        <Badge variant="outline" className="text-[10px]">
                          You
                        </Badge>
                      )}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {m.email ?? "—"}
                </TableCell>
                <TableCell>
                  <Badge variant={ROLE_VARIANT[m.role] ?? "muted"}>
                    {ROLE_LABELS[m.role] ?? m.role}
                  </Badge>
                </TableCell>
                <TableCell className="text-muted-foreground">
                  {m.departmentName ?? "—"}
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
      <p className="text-xs text-muted-foreground">
        This view is read-only. Roles are assigned in the database seed and
        govern what each member can do. Approval access is managed separately
        above.
      </p>
    </div>
  );
}
