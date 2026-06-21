"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { formatDistanceToNow } from "date-fns";
import { toast } from "sonner";
import {
  Bot,
  Check,
  Hash,
  Inbox,
  RotateCcw,
  Sparkles,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { confirmAiEvent, rejectAiEvent, undoAiEvent } from "@/lib/ai/actions";
import { titleCase } from "@/lib/utils";
import type { AiEvent } from "@/lib/db/schema";

type StatusMeta = {
  label: string;
  variant: "success" | "warning" | "muted" | "info" | "default";
};

const STATUS_META: Record<string, StatusMeta> = {
  auto_committed: { label: "Auto-logged", variant: "success" },
  draft: { label: "Needs confirm", variant: "warning" },
  confirmed: { label: "Confirmed", variant: "success" },
  rejected: { label: "Rejected", variant: "muted" },
  undone: { label: "Undone", variant: "muted" },
};

function confidencePct(c: number | null | undefined): string {
  if (c == null) return "—";
  return `${Math.round(c * 100)}%`;
}

export function AiEventList({ events }: { events: AiEvent[] }) {
  if (!events.length) {
    return (
      <EmptyState
        icon={<Inbox className="h-6 w-6" />}
        title="No messages yet"
        description="Send a simulated Slack message above and watch the AI route, extract and log it automatically."
      />
    );
  }

  return (
    <div className="flex flex-col gap-3">
      {events.map((event) => (
        <EventRow key={event.id} event={event} />
      ))}
    </div>
  );
}

function EventRow({ event }: { event: AiEvent }) {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();

  const meta = STATUS_META[event.status] ?? {
    label: titleCase(event.status),
    variant: "muted" as const,
  };

  const run = (
    fn: () => Promise<unknown>,
    success: string,
  ) => {
    startTransition(async () => {
      try {
        await fn();
        toast.success(success);
        router.refresh();
      } catch {
        toast.error("Something went wrong. Please try again.");
      }
    });
  };

  const showConfirm = event.status === "draft";
  const showUndo =
    event.status === "auto_committed" || event.status === "confirmed";

  return (
    <Card className="p-4">
      <div className="flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Hash className="h-3.5 w-3.5" />
          {event.channel ?? "unknown"}
        </span>
        {event.intent && (
          <Badge variant="info" className="gap-1">
            <Sparkles className="h-3 w-3" />
            {titleCase(event.intent)}
          </Badge>
        )}
        <Badge variant="outline">{confidencePct(event.confidence)} confidence</Badge>
        <Badge variant={meta.variant}>{meta.label}</Badge>
        <span className="ml-auto text-[11px] text-muted-foreground">
          {formatDistanceToNow(new Date(event.createdAt), { addSuffix: true })}
        </span>
      </div>

      {event.summary && (
        <p className="mt-2 text-sm font-medium text-foreground">{event.summary}</p>
      )}

      <div className="mt-2 rounded-lg border-l-2 border-border bg-muted/40 px-3 py-2 text-xs italic text-muted-foreground">
        “{event.rawText}”
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-2">
        <span className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
          <Bot className="h-3.5 w-3.5" />
          {event.modelUsed ?? "model"}
        </span>

        <div className="ml-auto flex items-center gap-2">
          {showConfirm && (
            <>
              <Button
                size="sm"
                disabled={isPending}
                onClick={() =>
                  run(() => confirmAiEvent(event.id), "Confirmed and logged")
                }
              >
                <Check className="mr-1 h-3.5 w-3.5" />
                Confirm
              </Button>
              <Button
                size="sm"
                variant="destructive"
                disabled={isPending}
                onClick={() =>
                  run(() => rejectAiEvent(event.id), "Draft rejected")
                }
              >
                <X className="mr-1 h-3.5 w-3.5" />
                Reject
              </Button>
            </>
          )}
          {showUndo && (
            <Button
              size="sm"
              variant="outline"
              disabled={isPending}
              onClick={() => run(() => undoAiEvent(event.id), "Action undone")}
            >
              <RotateCcw className="mr-1 h-3.5 w-3.5" />
              Undo
            </Button>
          )}
        </div>
      </div>
    </Card>
  );
}
