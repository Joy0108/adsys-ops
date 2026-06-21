import Link from "next/link";
import {
  ArrowRight,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Inbox,
  ShoppingCart,
  Sparkles,
} from "lucide-react";
import { PageHeader } from "@/components/shell/page-header";
import { StatCard } from "@/components/shared/stat-card";
import { EmptyState } from "@/components/shared/empty-state";
import { Card } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { getDashboardSummary, type Insight } from "@/lib/domain/dashboard";
import { listAiEvents, aiStats } from "@/lib/domain/ai-events";
import { SlackSimulator } from "@/components/insights/slack-simulator";
import { AiEventList } from "@/components/insights/ai-event-list";

const SEVERITY_ORDER: Insight["severity"][] = ["high", "medium", "low"];

const SEVERITY_META: Record<
  Insight["severity"],
  { label: string; border: string; badge: "destructive" | "warning" | "info" }
> = {
  high: { label: "High priority", border: "border-l-destructive", badge: "destructive" },
  medium: { label: "Needs attention", border: "border-l-warning", badge: "warning" },
  low: { label: "For awareness", border: "border-l-info", badge: "info" },
};

const KIND_ICON: Record<Insight["kind"], React.ReactNode> = {
  delay: <Clock className="h-4 w-4" />,
  inventory: <Boxes className="h-4 w-4" />,
  approval: <ClipboardCheck className="h-4 w-4" />,
  procurement: <ShoppingCart className="h-4 w-4" />,
};

export default async function InsightsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const sp = await searchParams;
  const tabParam = Array.isArray(sp.tab) ? sp.tab[0] : sp.tab;
  const defaultTab = tabParam === "inbox" ? "inbox" : "insights";

  const [summary, events, ai] = await Promise.all([
    getDashboardSummary(),
    listAiEvents(40),
    aiStats(),
  ]);

  const insights = summary.insights;
  const grouped = SEVERITY_ORDER.map((sev) => ({
    severity: sev,
    items: insights.filter((i) => i.severity === sev),
  })).filter((g) => g.items.length > 0);

  return (
    <div>
      <PageHeader
        title="AI Insights"
        description="Risks, delays and the live Slack inbox"
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="AI events"
          value={ai.total}
          hint="Messages processed"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <StatCard
          label="Auto-logged"
          value={ai.autoCommitted}
          hint="High-confidence commits"
          tone="success"
          icon={<CheckCircle2 className="h-4 w-4" />}
        />
        <StatCard
          label="Awaiting confirm"
          value={ai.pending}
          hint="Drafts to review"
          tone="warning"
          icon={<Clock className="h-4 w-4" />}
        />
        <StatCard
          label="Confirmed"
          value={ai.confirmed}
          hint="Manually approved"
          icon={<ClipboardCheck className="h-4 w-4" />}
        />
      </div>

      <Tabs defaultValue={defaultTab}>
        <TabsList>
          <TabsTrigger value="insights">AI Insights</TabsTrigger>
          <TabsTrigger value="inbox">Slack Inbox</TabsTrigger>
        </TabsList>

        <TabsContent value="insights">
          {grouped.length === 0 ? (
            <EmptyState
              icon={<Sparkles className="h-6 w-6" />}
              title="All clear"
              description="No risks or delays detected right now. New insights will appear here as the data changes."
            />
          ) : (
            <div className="space-y-6">
              {grouped.map((group) => {
                const meta = SEVERITY_META[group.severity];
                return (
                  <section key={group.severity} className="space-y-3">
                    <div className="flex items-center gap-2">
                      <h2 className="text-sm font-semibold tracking-tight">
                        {meta.label}
                      </h2>
                      <Badge variant={meta.badge}>{group.items.length}</Badge>
                    </div>
                    <div className="grid gap-3 md:grid-cols-2">
                      {group.items.map((insight, idx) => (
                        <InsightCard key={`${group.severity}-${idx}`} insight={insight} />
                      ))}
                    </div>
                  </section>
                );
              })}
            </div>
          )}
        </TabsContent>

        <TabsContent value="inbox">
          <div className="space-y-6">
            <SlackSimulator />
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <Inbox className="h-4 w-4 text-muted-foreground" />
                <h2 className="text-sm font-semibold tracking-tight">Recent activity</h2>
              </div>
              <AiEventList events={events} />
            </div>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}

function InsightCard({ insight }: { insight: Insight }) {
  const meta = SEVERITY_META[insight.severity];
  return (
    <Link href={insight.href} className="group block">
      <Card
        className={cn(
          "h-full border-l-4 p-4 transition-shadow hover:shadow-md",
          meta.border,
        )}
      >
        <div className="flex items-start gap-3">
          <span className="mt-0.5 text-muted-foreground">{KIND_ICON[insight.kind]}</span>
          <div className="min-w-0 flex-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="text-sm font-medium text-foreground">{insight.title}</h3>
              <Badge variant={meta.badge} className="shrink-0">
                {insight.severity}
              </Badge>
            </div>
            <p className="mt-1 text-xs text-muted-foreground">{insight.detail}</p>
            <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-primary opacity-0 transition-opacity group-hover:opacity-100">
              View
              <ArrowRight className="h-3 w-3" />
            </span>
          </div>
        </div>
      </Card>
    </Link>
  );
}
