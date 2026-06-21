"use client";
import { Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { toCsv, type CsvColumn } from "@/lib/csv";

export function ExportCsvButton<T>({
  filename,
  columns,
  rows,
  label = "Export CSV",
  size = "sm",
  variant = "outline",
  disabled,
}: {
  filename: string;
  columns: CsvColumn<T>[];
  rows: T[];
  label?: string;
  size?: "default" | "sm" | "lg" | "icon";
  variant?: "default" | "outline" | "secondary" | "ghost";
  disabled?: boolean;
}) {
  function download() {
    const csv = toCsv(columns, rows);
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename.endsWith(".csv") ? filename : `${filename}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
  return (
    <Button variant={variant} size={size} onClick={download} disabled={disabled || rows.length === 0}>
      <Download className="h-4 w-4" />
      {label}
    </Button>
  );
}
