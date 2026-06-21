import { type ClassValue, clsx } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/** Format an INR amount compactly: 1019.94 -> "₹1,020", 1250000 -> "₹12.5L". */
export function formatINR(value: number | null | undefined): string {
  if (value == null || Number.isNaN(value)) return "—";
  if (Math.abs(value) >= 10_000_000)
    return `₹${(value / 10_000_000).toFixed(2)}Cr`;
  if (Math.abs(value) >= 100_000) return `₹${(value / 100_000).toFixed(2)}L`;
  return `₹${Math.round(value).toLocaleString("en-IN")}`;
}

/** Days between a date and today (positive = overdue/elapsed). */
export function daysFromToday(date: Date | string | null | undefined): number | null {
  if (!date) return null;
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return null;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(d);
  target.setHours(0, 0, 0, 0);
  return Math.round((today.getTime() - target.getTime()) / 86_400_000);
}

/** Expiry tier mirroring the spreadsheet: RED < 90 days, AMBER < 1 year, else GREEN. */
export function expiryTier(
  expiry: Date | string | null | undefined,
): "red" | "amber" | "green" | "none" {
  const days = daysFromToday(expiry);
  if (days == null) return "none";
  const until = -days; // days remaining until expiry
  if (until < 90) return "red";
  if (until < 365) return "amber";
  return "green";
}

export function initials(name: string): string {
  return name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? "")
    .join("");
}

export function titleCase(s: string): string {
  return s.replace(/[_-]+/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}
