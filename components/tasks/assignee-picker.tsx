"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Users, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import {
  Command,
  CommandInput,
  CommandList,
  CommandEmpty,
  CommandGroup,
  CommandItem,
} from "@/components/ui/command";
import {
  Tooltip,
  TooltipTrigger,
  TooltipContent,
  TooltipProvider,
} from "@/components/ui/tooltip";
import { cn, initials, titleCase } from "@/lib/utils";

export type AssigneeOption = { id: string; name: string; role?: string };

/**
 * Reusable multi-select for users. Controlled via `value` (string[] of user
 * ids). Selected people show as removable avatar chips; the popover holds a
 * searchable command list with checkboxes. Different rows can each own their
 * own picker instance.
 */
export function AssigneePicker({
  options,
  value,
  onChange,
  disabled,
  placeholder = "Assign people…",
  className,
}: {
  options: AssigneeOption[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);

  const byId = React.useMemo(() => {
    const m = new Map<string, AssigneeOption>();
    for (const o of options) m.set(o.id, o);
    return m;
  }, [options]);

  const selected = value.map((id) => byId.get(id)).filter(Boolean) as AssigneeOption[];

  function toggle(id: string) {
    if (value.includes(id)) onChange(value.filter((v) => v !== id));
    else onChange([...value, id]);
  }

  function remove(id: string) {
    onChange(value.filter((v) => v !== id));
  }

  return (
    <div className={cn("flex flex-col gap-2", className)}>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="h-9 w-full justify-between font-normal"
          >
            <span className="flex items-center gap-2 text-muted-foreground">
              <Users className="h-3.5 w-3.5" />
              {selected.length > 0
                ? `${selected.length} assigned`
                : placeholder}
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[260px] p-0" align="start">
          <Command>
            <CommandInput placeholder="Search people…" />
            <CommandList>
              <CommandEmpty>No one found.</CommandEmpty>
              <CommandGroup>
                {options.map((o) => {
                  const isSelected = value.includes(o.id);
                  return (
                    <CommandItem
                      key={o.id}
                      value={o.name}
                      onSelect={() => toggle(o.id)}
                    >
                      <span
                        className={cn(
                          "flex h-4 w-4 items-center justify-center rounded-sm border",
                          isSelected
                            ? "border-primary bg-primary text-primary-foreground"
                            : "border-muted-foreground/40",
                        )}
                      >
                        {isSelected && <Check className="h-3 w-3" />}
                      </span>
                      <Avatar className="h-6 w-6">
                        <AvatarFallback className="text-[10px]">
                          {initials(o.name)}
                        </AvatarFallback>
                      </Avatar>
                      <span className="flex min-w-0 flex-col">
                        <span className="truncate text-sm">{o.name}</span>
                        {o.role && (
                          <span className="truncate text-[11px] text-muted-foreground">
                            {titleCase(o.role)}
                          </span>
                        )}
                      </span>
                    </CommandItem>
                  );
                })}
              </CommandGroup>
            </CommandList>
          </Command>
        </PopoverContent>
      </Popover>

      {selected.length > 0 && (
        <TooltipProvider delayDuration={200}>
          <div className="flex flex-wrap gap-1.5">
            {selected.map((s) => (
              <Tooltip key={s.id}>
                <TooltipTrigger asChild>
                  <span className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 py-0.5 pl-0.5 pr-1.5 text-xs">
                    <Avatar className="h-5 w-5">
                      <AvatarFallback className="text-[9px]">
                        {initials(s.name)}
                      </AvatarFallback>
                    </Avatar>
                    <span className="max-w-[120px] truncate">{s.name}</span>
                    <button
                      type="button"
                      onClick={() => remove(s.id)}
                      disabled={disabled}
                      className="rounded-full text-muted-foreground hover:text-destructive"
                      aria-label={`Remove ${s.name}`}
                    >
                      <X className="h-3 w-3" />
                    </button>
                  </span>
                </TooltipTrigger>
                <TooltipContent>{s.name}</TooltipContent>
              </Tooltip>
            ))}
          </div>
        </TooltipProvider>
      )}
    </div>
  );
}
