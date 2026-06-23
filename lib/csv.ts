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

// ---------------------------------------------------------------- parsing
/** Tokenize CSV text into records (handles quoted fields, commas, newlines, "" escapes). */
function parseRecords(text: string): string[][] {
  const out: string[][] = [];
  let row: string[] = [];
  let field = "";
  let inQuotes = false;
  const s = text.replace(/^﻿/, ""); // strip BOM
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (inQuotes) {
      if (c === '"') {
        if (s[i + 1] === '"') { field += '"'; i++; } else inQuotes = false;
      } else field += c;
    } else if (c === '"') inQuotes = true;
    else if (c === ",") { row.push(field); field = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && s[i + 1] === "\n") i++;
      row.push(field); field = "";
      out.push(row); row = [];
    } else field += c;
  }
  if (field !== "" || row.length) { row.push(field); out.push(row); }
  return out;
}

export function parseCsv(text: string): { headers: string[]; rows: Record<string, string>[] } {
  const records = parseRecords(text).filter((r) => r.some((c) => c.trim() !== ""));
  if (records.length === 0) return { headers: [], rows: [] };
  const headers = records[0].map((h) => h.trim());
  const rows = records.slice(1).map((r) => {
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => (obj[h] = (r[i] ?? "").trim()));
    return obj;
  });
  return { headers, rows };
}

export function csvNum(s: string): number | null {
  if (!s) return null;
  const n = Number(String(s).replace(/[^0-9.\-]/g, ""));
  return Number.isFinite(n) ? n : null;
}

export function csvDate(s: string): string | null {
  if (!s) return null;
  const d = new Date(s);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().slice(0, 10);
}

/** Build a flexible getter that matches a row's columns by normalized header name. */
export function rowGetter(row: Record<string, string>) {
  const norm: Record<string, string> = {};
  const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
  for (const k of Object.keys(row)) norm[key(k)] = row[k];
  return (...aliases: string[]): string => {
    for (const a of aliases) {
      const v = norm[key(a)];
      if (v != null && v !== "") return v;
    }
    return "";
  };
}
