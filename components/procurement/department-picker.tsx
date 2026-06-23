"use client";

import * as React from "react";
import { Check, ChevronsUpDown, X } from "lucide-react";

import { cn } from "@/lib/utils";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";

export type DeptPickerOption = { id: string; name: string; color?: string | null };

/**
 * Reusable multi-department picker: a Popover with a checkbox row per
 * department. Value is a string[] of department ids; selected departments are
 * shown as small chips below the trigger.
 */
export function DepartmentPicker({
  departments,
  value,
  onChange,
  disabled,
  placeholder = "Select departments…",
}: {
  departments: DeptPickerOption[];
  value: string[];
  onChange: (next: string[]) => void;
  disabled?: boolean;
  placeholder?: string;
}) {
  const [open, setOpen] = React.useState(false);

  const selected = React.useMemo(
    () => departments.filter((d) => value.includes(d.id)),
    [departments, value],
  );

  function toggle(id: string) {
    onChange(
      value.includes(id) ? value.filter((v) => v !== id) : [...value, id],
    );
  }

  function remove(id: string) {
    onChange(value.filter((v) => v !== id));
  }

  return (
    <div className="grid gap-1.5">
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button
            type="button"
            variant="outline"
            role="combobox"
            aria-expanded={open}
            disabled={disabled}
            className="w-full justify-between font-normal"
          >
            <span
              className={cn(
                "truncate",
                selected.length === 0 && "text-muted-foreground",
              )}
            >
              {selected.length === 0
                ? placeholder
                : selected.length === 1
                  ? selected[0].name
                  : `${selected.length} departments`}
            </span>
            <ChevronsUpDown className="ml-2 h-4 w-4 shrink-0 opacity-50" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="start" className="w-64 p-1.5">
          {departments.length === 0 ? (
            <p className="px-2 py-3 text-center text-sm text-muted-foreground">
              No departments available.
            </p>
          ) : (
            <div className="max-h-60 space-y-0.5 overflow-y-auto">
              {departments.map((d) => {
                const checked = value.includes(d.id);
                return (
                  <button
                    key={d.id}
                    type="button"
                    onClick={() => toggle(d.id)}
                    className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent"
                  >
                    <span
                      className={cn(
                        "flex h-4 w-4 shrink-0 items-center justify-center rounded border",
                        checked
                          ? "border-primary bg-primary text-primary-foreground"
                          : "border-input",
                      )}
                    >
                      {checked && <Check className="h-3 w-3" />}
                    </span>
                    {d.color ? (
                      <span
                        className="h-2.5 w-2.5 shrink-0 rounded-full"
                        style={{ backgroundColor: d.color }}
                      />
                    ) : null}
                    <span className="truncate">{d.name}</span>
                  </button>
                );
              })}
            </div>
          )}
        </PopoverContent>
      </Popover>

      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1">
          {selected.map((d) => (
            <Badge key={d.id} variant="secondary" className="gap-1 pr-1">
              {d.name}
              {!disabled && (
                <button
                  type="button"
                  onClick={() => remove(d.id)}
                  className="rounded-full text-muted-foreground hover:text-foreground"
                  aria-label={`Remove ${d.name}`}
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </Badge>
          ))}
        </div>
      )}
    </div>
  );
}
