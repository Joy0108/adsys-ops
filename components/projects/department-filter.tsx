"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Check, ChevronDown, LayoutGrid, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";

export type DepartmentOption = {
  id: string;
  name: string;
  color: string | null;
};

export function DepartmentFilter({
  departments,
  selectedIds,
}: {
  departments: DepartmentOption[];
  selectedIds: string[];
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);

  // Local working selection, seeded from the active query and kept in sync.
  const [draft, setDraft] = React.useState<string[]>(selectedIds);
  React.useEffect(() => {
    setDraft(selectedIds);
  }, [selectedIds]);

  const selected = new Set(draft);

  function push(ids: string[]) {
    const params = new URLSearchParams();
    if (ids.length) params.set("depts", ids.join(","));
    const qs = params.toString();
    router.push(qs ? `/projects?${qs}` : "/projects");
  }

  function toggle(id: string) {
    const next = selected.has(id)
      ? draft.filter((x) => x !== id)
      : [...draft, id];
    setDraft(next);
    push(next);
  }

  function clearAll() {
    setDraft([]);
    push([]);
  }

  const selectedDepts = departments.filter((d) => selected.has(d.id));
  const allActive = draft.length === 0;

  return (
    <div className="flex flex-wrap items-center justify-end gap-2">
      {/* Active selection as chips */}
      {allActive ? (
        <Badge variant="muted" className="gap-1.5">
          <LayoutGrid className="h-3 w-3" />
          All departments
        </Badge>
      ) : (
        selectedDepts.map((d) => (
          <Badge
            key={d.id}
            variant="secondary"
            className="gap-1.5 pr-1"
          >
            <span
              className="inline-block h-2 w-2 rounded-full"
              style={{ background: d.color ?? "hsl(var(--muted-foreground))" }}
            />
            {d.name}
            <button
              type="button"
              onClick={() => toggle(d.id)}
              aria-label={`Remove ${d.name}`}
              className="rounded-sm opacity-60 transition-opacity hover:opacity-100"
            >
              <X className="h-3 w-3" />
            </button>
          </Badge>
        ))
      )}

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button variant="outline" size="sm" className="gap-1.5">
            Departments
            {!allActive && (
              <span className="rounded bg-primary/10 px-1.5 text-xs font-medium text-primary tabular-nums">
                {draft.length}
              </span>
            )}
            <ChevronDown className="h-4 w-4 opacity-60" />
          </Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-64 p-0">
          <div className="flex items-center justify-between border-b px-3 py-2">
            <span className="text-xs font-medium text-muted-foreground">
              Filter by department
            </span>
            {!allActive && (
              <button
                type="button"
                onClick={clearAll}
                className="text-xs font-medium text-primary hover:underline"
              >
                Clear
              </button>
            )}
          </div>

          <div className="max-h-72 overflow-y-auto scroll-thin p-1.5">
            {/* All departments reset */}
            <button
              type="button"
              onClick={clearAll}
              className={cn(
                "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent",
                allActive && "bg-accent/60",
              )}
            >
              <span className="flex h-4 w-4 items-center justify-center">
                {allActive && <Check className="h-4 w-4 text-primary" />}
              </span>
              <LayoutGrid className="h-3.5 w-3.5 text-muted-foreground" />
              <span className="font-medium">All departments</span>
            </button>

            <div className="my-1 h-px bg-border" />

            {departments.map((d) => {
              const on = selected.has(d.id);
              return (
                <button
                  key={d.id}
                  type="button"
                  onClick={() => toggle(d.id)}
                  className={cn(
                    "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm transition-colors hover:bg-accent",
                    on && "bg-accent/60",
                  )}
                >
                  <span
                    className={cn(
                      "flex h-4 w-4 items-center justify-center rounded border",
                      on
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-input",
                    )}
                  >
                    {on && <Check className="h-3 w-3" />}
                  </span>
                  <span
                    className="inline-block h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{
                      background: d.color ?? "hsl(var(--muted-foreground))",
                    }}
                  />
                  <span className="truncate">{d.name}</span>
                </button>
              );
            })}

            {departments.length === 0 && (
              <p className="px-2.5 py-6 text-center text-xs text-muted-foreground">
                No departments defined.
              </p>
            )}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
}
