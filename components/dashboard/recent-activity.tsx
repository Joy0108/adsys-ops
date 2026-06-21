import { formatDistanceToNow } from "date-fns";
import { Activity, MessageSquare } from "lucide-react";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { initials } from "@/lib/utils";

type DailyUpdate = {
  id: string;
  rawText: string;
  summary: string | null;
  status: string;
  createdAt: Date | string;
  userName: string | null;
};

function relativeTime(value: Date | string): string {
  const d = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(d.getTime())) return "";
  return formatDistanceToNow(d, { addSuffix: true });
}

export function RecentActivity({ updates }: { updates: DailyUpdate[] }) {
  return (
    <Card className="h-full">
      <CardHeader className="pb-3">
        <div className="flex items-center gap-2">
          <Activity className="h-4 w-4 text-info" />
          <CardTitle className="text-base">Recent activity</CardTitle>
        </div>
        <CardDescription>Latest field updates logged from the team.</CardDescription>
      </CardHeader>
      <CardContent>
        {updates.length === 0 ? (
          <EmptyState
            icon={<MessageSquare className="h-6 w-6" />}
            title="No updates yet"
            description="Daily updates from Slack and the team will show up here."
          />
        ) : (
          <ul className="flex flex-col gap-1">
            {updates.map((u) => {
              const name = u.userName ?? "Unknown";
              const text = u.summary?.trim() || u.rawText;
              return (
                <li
                  key={u.id}
                  className="flex items-start gap-3 rounded-lg px-2 py-2.5 transition-colors hover:bg-muted/40"
                >
                  <Avatar className="mt-0.5 h-7 w-7 shrink-0">
                    <AvatarFallback className="text-[10px]">{initials(name)}</AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <p className="line-clamp-2 text-sm text-foreground">{text}</p>
                    <div className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted-foreground">
                      <span className="font-medium text-foreground/80">{name}</span>
                      <span aria-hidden>·</span>
                      <span>{relativeTime(u.createdAt)}</span>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
