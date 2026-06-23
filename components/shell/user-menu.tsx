"use client";
import * as React from "react";
import { ChevronsUpDown, LogOut } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { initials } from "@/lib/utils";
import { ROLE_LABELS, type Role } from "@/lib/auth/rbac";
import { signOut } from "@/lib/auth/actions";

type U = {
  id: string;
  name: string;
  role: Role;
  departmentName: string | null;
  email?: string | null;
};

export function UserMenu({ current }: { current: U }) {
  const [pending, startTransition] = React.useTransition();
  return (
    <DropdownMenu>
      <DropdownMenuTrigger className="flex items-center gap-2 rounded-lg border px-2 py-1.5 transition-colors hover:bg-accent disabled:opacity-60" disabled={pending}>
        <Avatar className="h-7 w-7">
          <AvatarFallback>{initials(current.name)}</AvatarFallback>
        </Avatar>
        <div className="hidden text-left leading-tight sm:block">
          <div className="text-xs font-medium">{current.name}</div>
          <div className="text-[10px] text-muted-foreground">
            {ROLE_LABELS[current.role]}
            {current.departmentName ? ` · ${current.departmentName}` : ""}
          </div>
        </div>
        <ChevronsUpDown className="h-3.5 w-3.5 text-muted-foreground" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-60">
        <DropdownMenuLabel className="font-normal">
          <div className="text-sm font-medium">{current.name}</div>
          {current.email && (
            <div className="truncate text-[11px] text-muted-foreground">{current.email}</div>
          )}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          className="text-destructive focus:text-destructive"
          onSelect={(e) => {
            e.preventDefault();
            startTransition(() => signOut());
          }}
        >
          <LogOut className="h-4 w-4" />
          Sign out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
