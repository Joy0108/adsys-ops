import "server-only";
import { workItemStats } from "./work-items";
import { procurementStats } from "./procurement";
import { inventoryStats } from "./inventory";
import { computeInsights } from "./insights";

export type Insight = {
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  href: string;
};

export async function getDashboardSummary() {
  const [work, proc, inv, groups] = await Promise.all([
    workItemStats(),
    procurementStats(),
    inventoryStats(),
    computeInsights(),
  ]);

  // Collapse the computed insight groups into a compact risk list for the
  // dashboard panel (no external AI — pure rules over live data).
  const insights: Insight[] = groups
    .filter((g) => g.items.length > 0)
    .map((g) => ({
      severity: g.severity,
      title: `${g.items.length} ${g.title.toLowerCase()}`,
      detail: g.items[0]
        ? `${g.items[0].title}${g.items[0].meta ? ` — ${g.items[0].meta}` : ""}`
        : g.description,
      href: g.items[0]?.href ?? "/insights",
    }));

  const order = { high: 0, medium: 1, low: 2 } as const;
  insights.sort((a, b) => order[a.severity] - order[b.severity]);

  return { work, proc, inv, insights };
}
