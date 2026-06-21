"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Send, Sparkles, Zap } from "lucide-react";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { DEMO_CHANNELS } from "@/lib/slack/router";
import { simulateMessage } from "@/lib/ai/actions";
import { titleCase } from "@/lib/utils";

type ProcessResult = Awaited<ReturnType<typeof simulateMessage>>;

const EXAMPLES: { channel: string; text: string }[] = [
  {
    channel: "purchase-request-report",
    text: "We need 500 CBC cartridges by next week.",
  },
  {
    channel: "inventory-alerts",
    text: "Current reagent stock will only last 7 days.",
  },
  {
    channel: "po-approvals",
    text: "PO-104 requires approval from finance.",
  },
  {
    channel: "daily-updates",
    text: "Completed vendor discussion. Inventory stock verified. Customer demo conducted. Blocker: vial colour method not finalised.",
  },
];

export function SlackSimulator() {
  const router = useRouter();
  const [isPending, startTransition] = React.useTransition();
  const [channel, setChannel] = React.useState<string>(DEMO_CHANNELS[0].id);
  const [text, setText] = React.useState("");
  const [result, setResult] = React.useState<ProcessResult | null>(null);

  function fill(example: { channel: string; text: string }) {
    setChannel(example.channel);
    setText(example.text);
  }

  function send() {
    const trimmed = text.trim();
    if (!trimmed) {
      toast.error("Type a message to simulate.");
      return;
    }
    startTransition(async () => {
      try {
        const res = await simulateMessage({ channel, text: trimmed });
        setResult(res);
        if (res.committed) {
          toast.success(`✅ Auto-logged: ${res.summary}`);
        } else {
          toast.message(`📝 Draft created (needs confirm): ${res.summary}`);
        }
        router.refresh();
      } catch {
        toast.error("Could not process the message. Please try again.");
      }
    });
  }

  const channelLabel =
    DEMO_CHANNELS.find((c) => c.id === channel)?.label ?? channel;

  return (
    <Card className="glass">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-primary" />
          Simulate a Slack message
        </CardTitle>
        <CardDescription>
          Post into a channel and watch the AI route, extract and log it. High-confidence
          messages auto-commit; low-confidence wait for confirmation.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-[200px_1fr]">
          <div className="space-y-1.5">
            <Label htmlFor="slack-channel">Channel</Label>
            <Select value={channel} onValueChange={setChannel}>
              <SelectTrigger id="slack-channel">
                <SelectValue placeholder="Select channel" />
              </SelectTrigger>
              <SelectContent>
                {DEMO_CHANNELS.map((c) => (
                  <SelectItem key={c.id} value={c.id}>
                    {c.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="slack-text">Message</Label>
            <Textarea
              id="slack-text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={`Type a message for ${channelLabel}…`}
              rows={3}
              className="resize-none"
            />
          </div>
        </div>

        <div className="space-y-2">
          <p className="text-xs font-medium text-muted-foreground">Quick examples</p>
          <div className="flex flex-wrap gap-2">
            {EXAMPLES.map((ex) => (
              <Button
                key={ex.channel}
                type="button"
                variant="outline"
                size="sm"
                disabled={isPending}
                onClick={() => fill(ex)}
              >
                {DEMO_CHANNELS.find((c) => c.id === ex.channel)?.label ?? ex.channel}
              </Button>
            ))}
          </div>
        </div>

        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-muted-foreground">
            High-confidence messages auto-commit; low-confidence wait for confirmation.
          </p>
          <Button onClick={send} disabled={isPending}>
            <Send className="mr-1 h-4 w-4" />
            {isPending ? "Sending…" : "Send"}
          </Button>
        </div>

        {result && (
          <div className="rounded-lg border bg-muted/30 p-3">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
                <Zap className="h-3.5 w-3.5 text-primary" />
                Last result
              </span>
              <Badge variant="info">{titleCase(result.intent)}</Badge>
              <Badge variant="outline">
                {Math.round(result.confidence * 100)}% confidence
              </Badge>
              {result.committed ? (
                <Badge variant="success">Auto-logged</Badge>
              ) : (
                <Badge variant="warning">Needs confirm</Badge>
              )}
              <span className="text-[11px] text-muted-foreground">{result.model}</span>
            </div>
            <p className="mt-2 text-sm text-foreground">{result.summary}</p>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
