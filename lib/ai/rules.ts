import type { AiProvider, ExtractionFields, ExtractionResult, Intent } from "./types";

// Deterministic, dependency-free extractor. Always available (works offline) and
// also serves as the prior when an LLM provider is configured.

const DEPT_HINTS: Record<string, string> = {
  lab: "Lab", reagent: "Lab", chemical: "Lab", slide: "JCDC Prep", vial: "JCDC Prep",
  iso: "ISO / QMS", qms: "ISO / QMS", finance: "Grants & Finance", grant: "Grants & Finance",
  procurement: "Procurement & Payments", vendor: "Procurement & Payments",
  rnd: "R&D", research: "R&D", "r&d": "R&D",
};

function guessDepartment(text: string): string | null {
  const t = text.toLowerCase();
  for (const [k, v] of Object.entries(DEPT_HINTS)) if (t.includes(k)) return v;
  return null;
}

function urgency(text: string): ExtractionFields["urgency"] {
  const t = text.toLowerCase();
  if (/\b(urgent|asap|immediately|critical|emergency)\b/.test(t)) return "critical";
  if (/\b(next week|by .* week|soon|priority|running out)\b/.test(t)) return "high";
  if (/\b(whenever|no rush|low priority)\b/.test(t)) return "low";
  return "normal";
}

function splitLines(text: string): string[] {
  return text
    .split(/\n|•|·|;|(?<=\.)\s+/)
    .map((s) => s.replace(/^[\s\-*•]+/, "").trim())
    .filter((s) => s.length > 2);
}

// Each tryX returns a result if it sees a signal, else null. `primed` (the
// channel pointed at this intent) raises confidence and lowers the signal bar.
type Try = (text: string, primed: boolean) => ExtractionResult | null;

const tryPurchase: Try = (text, primed) => {
  const t = text.toLowerCase();
  const qtyMatch = text.match(/(\d[\d,]*)\s*([a-zA-Z]+)?/);
  const wantsBuy = /\b(need|require|order|buy|purchase|procure|request)\b/.test(t);
  if (!primed && !(wantsBuy && qtyMatch)) return null;
  const qty = qtyMatch ? Number(qtyMatch[1].replace(/,/g, "")) : null;
  let item = text;
  if (qtyMatch) item = text.slice((qtyMatch.index ?? 0) + qtyMatch[0].length);
  item = item.replace(/\b(by|before|next|this)\b.*$/i, "").replace(/[.?!]+$/, "").trim();
  if (!item) item = text.replace(/\b(we|i)?\s*(need|require|order|buy|purchase)\b/i, "").trim();
  const fields: ExtractionFields = {
    item: item || text.trim(), qty, unit: qtyMatch?.[2] ?? null,
    urgency: urgency(text), department: guessDepartment(text), purpose: null,
  };
  const confidence = primed ? 0.9 : wantsBuy && qty ? 0.82 : 0.6;
  return { intent: "purchase_request", confidence, fields, model: "rules", summary: `Purchase request: ${fields.qty ?? ""} ${fields.unit ?? ""} ${fields.item}`.replace(/\s+/g, " ").trim() };
};

const tryInventory: Try = (text, primed) => {
  const t = text.toLowerCase();
  const daysMatch = text.match(/(\d+)\s*days?/i);
  const signal = /\b(run out|running low|stock will|will last|last only|reorder|out of stock|days? of stock|stock-?out|low stock)\b/.test(t) || (primed && /\b(stock|reagent|inventory)\b/.test(t));
  if (!primed && !signal) return null;
  const fields: ExtractionFields = {
    item: (text.match(/([A-Z][\w\s]+?)(stock|reagent)/i)?.[1] ?? "").trim() || undefined,
    daysOfStock: daysMatch ? Number(daysMatch[1]) : null,
    urgency: daysMatch && Number(daysMatch[1]) <= 7 ? "high" : "normal",
    department: guessDepartment(text) ?? "Lab",
  };
  const confidence = primed ? 0.85 : daysMatch ? 0.8 : 0.6;
  return { intent: "inventory_signal", confidence, fields, model: "rules", summary: `Inventory signal${fields.daysOfStock ? `: ~${fields.daysOfStock} days of stock` : ""}` };
};

const tryApproval: Try = (text, primed) => {
  const t = text.toLowerCase();
  const poMatch = text.match(/\bPO[-\s]?\d+\b/i);
  if (!primed && !/\b(approv|sign[\s-]?off|authoriz)\b/.test(t) && !poMatch) return null;
  const fields: ExtractionFields = {
    entityLabel: poMatch?.[0]?.toUpperCase().replace(/\s/, "-") ?? "Approval request",
    approver: text.match(/from\s+([A-Z][a-z]+)/)?.[1] ?? null,
    amount: null, urgency: urgency(text),
  };
  const confidence = primed ? 0.85 : poMatch ? 0.8 : 0.6;
  return { intent: "approval", confidence, fields, model: "rules", summary: `Approval needed: ${fields.entityLabel}` };
};

const tryDaily: Try = (text, primed) => {
  const t = text.toLowerCase();
  if (!primed && !/\b(completed|done|finished|blocker|blocked|pending|verified|conducted|submitted|shipped)\b/.test(t)) return null;
  const lines = splitLines(text);
  const completed = lines.filter((l) => /\b(completed|done|finished|verified|conducted|submitted|shipped)\b/i.test(l));
  const blockers = lines.filter((l) => /\b(blocker|blocked|waiting|issue|stuck|need camera|not (finalised|finalized|available))\b/i.test(l));
  const pending = lines.filter((l) => /\b(pending|need to|to be|will|todo|remaining|next)\b/i.test(l) && !completed.includes(l));
  const fields: ExtractionFields = { completed, blockers, pending };
  const confidence = primed ? 0.82 : 0.62;
  return { intent: "daily_update", confidence, fields, model: "rules", summary: `${completed.length} done, ${blockers.length} blocker(s), ${pending.length} pending` };
};

const tryTask: Try = (text, primed) => {
  const t = text.toLowerCase();
  if (!primed && !/\b(create|do|prepare|fix|review|finalize|finalise|setup|set up|coordinate)\b/.test(t)) return null;
  const fields: ExtractionFields = {
    title: text.replace(/[.?!]+$/, "").trim(),
    owner: text.match(/@(\w+)/)?.[1] ?? null,
    priority: /\b(urgent|asap)\b/.test(t) ? "urgent" : "medium",
    department: guessDepartment(text),
  };
  return { intent: "task", confidence: primed ? 0.7 : 0.55, fields, model: "rules", summary: `Task: ${fields.title}` };
};

const EXTRACTORS: Record<Exclude<Intent, "unknown">, Try> = {
  purchase_request: tryPurchase,
  inventory_signal: tryInventory,
  approval: tryApproval,
  daily_update: tryDaily,
  task: tryTask,
};

const CASCADE: (keyof typeof EXTRACTORS)[] = [
  "purchase_request", "inventory_signal", "approval", "daily_update", "task",
];

export function ruleExtract(text: string, priorIntent: Intent): ExtractionResult {
  // 1) Honour the channel: try the primed intent first.
  if (priorIntent !== "unknown" && EXTRACTORS[priorIntent]) {
    const primed = EXTRACTORS[priorIntent](text, true);
    if (primed) return primed;
  }
  // 2) Keyword cascade.
  for (const key of CASCADE) {
    const r = EXTRACTORS[key](text, false);
    if (r) return r;
  }
  return { intent: "unknown", confidence: 0.2, fields: {}, model: "rules", summary: "No clear action detected." };
}

export class RulesProvider implements AiProvider {
  name = "rules";
  async extract(text: string, priorIntent: Intent): Promise<ExtractionResult> {
    return ruleExtract(text, priorIntent);
  }
}
