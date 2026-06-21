"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, ArrowRight } from "lucide-react";
import {
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import type { NavItem } from "@/lib/nav";
import { NAV_ICONS } from "./icons";

const QUICK_ACTIONS = [
  { label: "New Task", href: "/tasks?new=1", resource: "tasks" },
  { label: "New Purchase Request", href: "/procurement?new=request", resource: "procurement" },
  { label: "Log Stock Withdrawal", href: "/inventory?new=withdrawal", resource: "inventory" },
  { label: "Open Slack Inbox", href: "/insights?tab=inbox", resource: "insights" },
] as const;

export function CommandPalette({ items }: { items: NavItem[] }) {
  const [open, setOpen] = React.useState(false);
  const router = useRouter();
  const allowed = new Set(items.map((i) => i.resource));

  React.useEffect(() => {
    const down = (e: KeyboardEvent) => {
      if (e.key === "k" && (e.metaKey || e.ctrlKey)) {
        e.preventDefault();
        setOpen((o) => !o);
      }
    };
    document.addEventListener("keydown", down);
    return () => document.removeEventListener("keydown", down);
  }, []);

  const go = (href: string) => {
    setOpen(false);
    router.push(href);
  };

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="flex h-9 w-full max-w-xs items-center gap-2 rounded-lg border bg-background/60 px-3 text-sm text-muted-foreground transition-colors hover:bg-accent"
      >
        <Search className="h-4 w-4" />
        <span className="flex-1 text-left">Search or jump to…</span>
        <kbd className="hidden sm:inline-flex items-center rounded border bg-muted px-1.5 text-[10px] font-medium">
          ⌘K
        </kbd>
      </button>

      <CommandDialog open={open} onOpenChange={setOpen}>
        <CommandInput placeholder="Type a command or search…" />
        <CommandList>
          <CommandEmpty>No results found.</CommandEmpty>
          <CommandGroup heading="Navigate">
            {items.map((item) => {
              const Icon = NAV_ICONS[item.iconKey];
              return (
                <CommandItem key={item.href} onSelect={() => go(item.href)} value={`nav ${item.label}`}>
                  {Icon && <Icon className="h-4 w-4 text-muted-foreground" />}
                  <span>{item.label}</span>
                  <span className="ml-auto text-xs text-muted-foreground">{item.description}</span>
                </CommandItem>
              );
            })}
          </CommandGroup>
          <CommandGroup heading="Quick actions">
            {QUICK_ACTIONS.filter((a) => allowed.has(a.resource as never)).map((a) => (
              <CommandItem key={a.href} onSelect={() => go(a.href)} value={`action ${a.label}`}>
                <Plus className="h-4 w-4 text-muted-foreground" />
                <span>{a.label}</span>
                <ArrowRight className="ml-auto h-3.5 w-3.5 text-muted-foreground" />
              </CommandItem>
            ))}
          </CommandGroup>
        </CommandList>
      </CommandDialog>
    </>
  );
}
