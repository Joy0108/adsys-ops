"use client";

import * as React from "react";
import { Check, ChevronsUpDown, Building2, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverTrigger,
  PopoverContent,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type DepartmentOption = { id: string; name: string; color?: string | null };

/**
 * Reusable multi-department selector. Controlled via `value` (string[] of
 * department ids). A Popover holds a checklist of departments; selected
 * departments show as small removable chips below the trigger.
 */
export function DepartmentPicker({
  options,
  value,
  onChange,
  disabled,
  placeholder = "Select departments…",
  className,
}: {
  options: DepartmentOption[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
  className?: string;
}) {
  const [open, setOpen] = React.useState(false);

  const byId = React.useMemo(() => {
    const m = new Map<string, DepartmentOption>();
    for (const o of options) m.set(o.id, o);
    return m;
  }, [options]);

  const selected = value
    .map((id) => byId.get(id))
    .filter(Boolean) as DepartmentOption[];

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
              <Building2 className="h-3.5 w-3.5" />
              {selected.length > 0
                ? `${selected.length} selected`
                : placeholder}
            </span>
            <ChevronsUpDown className="h-3.5 w-3.5 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent className="w-[260px] p-2" align="start">
          {options.length === 0 ? (
            <p className="px-2 py-3 text-center text-xs text-muted-foreground">
              No departments found.
            </p>
          ) : (
            <div className="max-h-64 space-y-0.5 overflow-y-auto">
              {options.map((o) => {
                const isSelected = value.includes(o.id);
                return (
                  <button
                    key={o.id}
                    type="button"
                    onClick={() => toggle(o.id)}
                    className={cn(
                      "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent",
                      isSelected && "bg-accent/50",
                    )}
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded-sm border",
                        isSelected
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-muted-foreground/40",
                      )}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </span>
                    {o.color && (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ background: o.color }}
                      />
                    )}
                    <span className="truncate">{o.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </PopoverContent>
      </Popover>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((s) => (
            <span
              key={s.id}
              className="inline-flex items-center gap-1.5 rounded-full border bg-muted/40 py-0.5 pl-2 pr-1 text-xs"
            >
              {s.color && (
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: s.color }}
                />
              )}
              <span className="max-w-[140px] truncate">{s.name}</span>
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
          ))}
        </div>
      )}
    </div>
  );
}
