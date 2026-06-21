// Tiny CSV builder shared across modules. Pure (safe to import anywhere).
export type CsvColumn<T> = { key: string; label: string; get?: (row: T) => unknown };

function esc(v: unknown): string {
  if (v == null) return "";
  const s = typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv<T>(columns: CsvColumn<T>[], rows: T[]): string {
  const header = columns.map((c) => esc(c.label)).join(",");
  const body = rows.map((r) =>
    columns.map((c) => esc(c.get ? c.get(r) : (r as Record<string, unknown>)[c.key])).join(","),
  );
  return [header, ...body].join("\n");
}
