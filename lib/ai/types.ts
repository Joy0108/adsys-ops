export type Intent =
  | "purchase_request"
  | "inventory_signal"
  | "approval"
  | "daily_update"
  | "task"
  | "unknown";

export type ExtractionFields = {
  // purchase_request
  item?: string;
  qty?: number | null;
  unit?: string | null;
  urgency?: "low" | "normal" | "high" | "critical";
  department?: string | null;
  purpose?: string | null;
  // inventory_signal
  daysOfStock?: number | null;
  // approval
  entityLabel?: string | null;
  approver?: string | null;
  amount?: number | null;
  // daily_update
  completed?: string[];
  blockers?: string[];
  pending?: string[];
  // task
  title?: string | null;
  owner?: string | null;
  priority?: "low" | "medium" | "high" | "urgent";
  due?: string | null;
};

export type ExtractionResult = {
  intent: Intent;
  confidence: number; // 0..1
  fields: ExtractionFields;
  summary: string;
  model: string;
};

export interface AiProvider {
  name: string;
  extract(text: string, priorIntent: Intent): Promise<ExtractionResult>;
}
