"use client";
import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Menu, Activity } from "lucide-react";
import { Sheet, SheetContent, SheetTrigger, SheetTitle } from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { NavItem } from "@/lib/nav";
import type { Role } from "@/lib/auth/rbac";
import { NAV_ICONS } from "./icons";
import { Logo } from "./logo";
import { CommandPalette } from "./command-palette";
import { ThemeToggle } from "./theme-toggle";
import { UserSwitcher } from "./user-switcher";
import { UserMenu } from "./user-menu";

type U = { id: string; name: string; role: Role; departmentName: string | null; email?: string | null };

export function Topbar({
  items,
  current,
  users,
  authMode = "dev",
}: {
  items: NavItem[];
  current: U;
  users: U[];
  authMode?: "dev" | "supabase";
}) {
  const pathname = usePathname();
  const active = items.find(
    (i) => pathname === i.href || pathname.startsWith(i.href + "/"),
  );

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b glass px-4 md:px-6">
      {/* mobile nav */}
      <Sheet>
        <SheetTrigger asChild>
          <Button variant="ghost" size="icon" className="md:hidden">
            <Menu className="h-5 w-5" />
          </Button>
        </SheetTrigger>
        <SheetContent side="left" className="w-64 p-0">
          <SheetTitle className="sr-only">Navigation</SheetTitle>
          <div className="flex h-16 items-center gap-2.5 px-5">
            <Logo className="h-8 w-8 rounded-lg" />
            <span className="text-sm font-semibold">Adsys Ops</span>
          </div>
          <nav className="space-y-1 px-3">
            {items.map((item) => {
              const Icon = NAV_ICONS[item.iconKey] ?? Activity;
              const isActive = pathname === item.href || pathname.startsWith(item.href + "/");
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium",
                    isActive ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-accent",
                  )}
                >
                  <Icon className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>
        </SheetContent>
      </Sheet>

      <div className="hidden md:block">
        <h1 className="text-sm font-semibold">{active?.label ?? "Adsys Ops"}</h1>
        <p className="text-[11px] text-muted-foreground">{active?.description ?? ""}</p>
      </div>

      <div className="flex-1 flex justify-center px-2">
        <CommandPalette items={items} />
      </div>

      <div className="flex items-center gap-1.5">
        <ThemeToggle />
        {authMode === "supabase" ? (
          <UserMenu current={current} />
        ) : (
          <UserSwitcher current={current} users={users} />
        )}
      </div>
    </header>
  );
}
