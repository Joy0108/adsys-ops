"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Plus, Trash2, Building2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { EmptyState } from "@/components/shared/empty-state";
import { addProviderAction, removeProviderAction } from "@/app/(app)/grants/actions";

export type ProviderRow = { id: string; name: string; notes: string | null };

export function ProviderManager({ providers }: { providers: ProviderRow[] }) {
  const router = useRouter();
  const [pending, startTransition] = React.useTransition();

  const [name, setName] = React.useState("");
  const [notes, setNotes] = React.useState("");

  function add() {
    if (!name.trim()) {
      toast.error("A provider name is required.");
      return;
    }
    startTransition(async () => {
      const res = await addProviderAction(name, notes);
      if (res.ok) {
        toast.success("Provider added.");
        setName("");
        setNotes("");
        router.refresh();
      } else {
        toast.error(res.error ?? "Could not add provider.");
      }
    });
  }

  function remove(id: string) {
    startTransition(async () => {
      const res = await removeProviderAction(id);
      if (res.ok) {
        toast.success("Provider removed.");
        router.refresh();
      } else {
        toast.error("Could not remove provider.");
      }
    });
  }

  return (
    <div className="space-y-3">
      {/* add form */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="p-name" className="text-[11px] text-muted-foreground">
            Provider name
          </Label>
          <Input
            id="p-name"
            placeholder="e.g. Insurance Co., MoH, BIRAC"
            value={name}
            onChange={(e) => setName(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                add();
              }
            }}
          />
        </div>
        <div className="grid flex-1 gap-1.5">
          <Label htmlFor="p-notes" className="text-[11px] text-muted-foreground">
            Notes
          </Label>
          <Input
            id="p-notes"
            placeholder="Optional"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>
        <Button onClick={add} disabled={pending} className="sm:w-auto">
          <Plus className="mr-1.5 h-4 w-4" />
          Add
        </Button>
      </div>

      {/* list */}
      {providers.length === 0 ? (
        <EmptyState
          icon={<Building2 className="h-6 w-6" />}
          title="No providers yet"
          description="Add the organisations that reimburse your expenses."
        />
      ) : (
        <ul className="divide-y rounded-xl border">
          {providers.map((p) => (
            <li
              key={p.id}
              className="flex items-center justify-between gap-3 px-3 py-2.5"
            >
              <div className="min-w-0">
                <div className="truncate text-sm font-medium">{p.name}</div>
                {p.notes && (
                  <div className="truncate text-xs text-muted-foreground">
                    {p.notes}
                  </div>
                )}
              </div>
              <Button
                variant="ghost"
                size="icon"
                className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                onClick={() => remove(p.id)}
                disabled={pending}
                aria-label={`Remove ${p.name}`}
              >
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
