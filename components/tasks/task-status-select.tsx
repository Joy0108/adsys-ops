"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import {
  Select,
  SelectTrigger,
  SelectValue,
  SelectContent,
  SelectItem,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { WORK_STATUS } from "@/lib/domain/labels";
import { updateTaskStatusAction } from "@/app/(app)/tasks/actions";

const STATUS_OPTIONS = [
  "todo",
  "in_progress",
  "waiting",
  "delayed",
  "blocked",
  "done",
] as const;

const DOT_TONE: Record<string, string> = {
  todo: "bg-muted-foreground",
  in_progress: "bg-info",
  waiting: "bg-warning",
  delayed: "bg-destructive",
  blocked: "bg-destructive",
  done: "bg-success",
};

export function TaskStatusSelect({
  id,
  status,
  className,
}: {
  id: string;
  status: string;
  className?: string;
}) {
  const router = useRouter();
  const [value, setValue] = React.useState(status);
  const [isPending, startTransition] = React.useTransition();

  React.useEffect(() => {
    setValue(status);
  }, [status]);

  function onChange(next: string) {
    if (next === value) return;
    const prev = value;
    setValue(next); // optimistic
    startTransition(async () => {
      const res = await updateTaskStatusAction(id, next);
      if (res.ok) {
        toast.success(`Moved to ${WORK_STATUS[next]?.label ?? next}`);
        router.refresh();
      } else {
        setValue(prev);
        toast.error(res.error ?? "Could not update status");
      }
    });
  }

  return (
    <Select value={value} onValueChange={onChange} disabled={isPending}>
      <SelectTrigger
        className={cn(
          "h-8 w-[150px] gap-2 text-xs",
          isPending && "opacity-60",
          className,
        )}
      >
        <span className="flex items-center gap-2">
          <span
            className={cn(
              "h-2 w-2 shrink-0 rounded-full",
              DOT_TONE[value] ?? "bg-muted-foreground",
            )}
          />
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent>
        {STATUS_OPTIONS.map((s) => (
          <SelectItem key={s} value={s} className="text-xs">
            <span className="flex items-center gap-2">
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  DOT_TONE[s] ?? "bg-muted-foreground",
                )}
              />
              {WORK_STATUS[s]?.label ?? s}
            </span>
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
