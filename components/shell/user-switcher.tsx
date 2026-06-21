"use client";
import * as React from "react";
import { ChevronsUpDown } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { initials } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/auth/rbac";
import { switchUser } from "@/lib/auth/actions";

type U = {
  id: string;
  name: string;
  role: Role;
  departmentName: string | null;
};

export function UserSwitcher({ current, users }: { current: U; users: U[] }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg border px-2 py-1.5 hover:bg-accent transition-colors disabled:opacity-60" disabled={pending}>
        <Avatar className="h-7 w-7">
          <AvatarFallback>{initials(current.name)}</AvatarFallback>
        </Avatar>
        <div className="hidden sm:block text-left leading-tight">
          <div className="text-xs font-medium">{current.name}</div>
          <div className="text-[10px] text-muted-foreground">{ROLE_LABELS[current.role]}</div>
        </div>
        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-64">
        <DropdownMenuLabel className="flex items-center justify-between">
          Switch user
          <Badge variant="muted" className="text-[10px]">dev mode</Badge>
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        {users.map((u) => (
          <DropdownMenuItem
            key={u.id}
            onSelect={() => startTransition(() => switchUser(u.id))}
            className="flex items-center gap-2"
          >
            <Avatar className="h-6 w-6">
              <AvatarFallback className="text-[10px]">{initials(u.name)}</AvatarFallback>
            </Avatar>
            <div className="flex-1 leading-tight">
              <div className="text-xs font-medium">{u.name}</div>
              <div className="text-[10px] text-muted-foreground">
                {ROLE_LABELS[u.role]}
                {u.departmentName ? ` · ${u.departmentName}` : ""}
              </div>
            </div>
            {u.id === current.id && <span className="text-[10px] text-primary">current</span>}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
