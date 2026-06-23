"use client";
import * as React from "react";
import { useRouter } from "next/navigation";
import { Upload, FileUp, Download, CheckCircle2, AlertTriangle } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger,
} from "@/components/ui/dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { parseCsv, toCsv } from "@/lib/csv";

export type ImportResult = { created: number; skipped: number; errors: string[] };

export function ImportCsvDialog({
  title,
  description,
  templateHeaders,
  sampleRow,
  action,
  label = "Import CSV",
  size = "sm",
}: {
  title: string;
  description?: string;
  templateHeaders: string[];
  sampleRow?: Record<string, string>;
  action: (rows: Record<string, string>[]) => Promise<ImportResult>;
  label?: string;
  size?: "default" | "sm" | "lg" | "icon";
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [fileName, setFileName] = React.useState("");
  const [parsed, setParsed] = React.useState<{ headers: string[]; rows: Record<string, string>[] } | null>(null);
  const [pending, startTransition] = React.useTransition();
  const inputRef = React.useRef<HTMLInputElement>(null);

  function reset() {
    setFileName(""); setParsed(null);
    if (inputRef.current) inputRef.current.value = "";
  }

  function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setFileName(file.name);
    const reader = new FileReader();
    reader.onload = () => {
      try {
        setParsed(parseCsv(String(reader.result ?? "")));
      } catch {
        toast.error("Could not read that CSV file.");
      }
    };
    reader.readAsText(file);
  }

  function downloadTemplate() {
    const cols = templateHeaders.map((h) => ({ key: h, label: h }));
    const csv = toCsv(cols, sampleRow ? [sampleRow] : []);
    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `${title.toLowerCase().replace(/\s+/g, "-")}-template.csv`;
    document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
  }

  function doImport() {
    if (!parsed || parsed.rows.length === 0) return;
    startTransition(async () => {
      try {
        const res = await action(parsed.rows);
        if (res.created > 0) {
          toast.success(`Imported ${res.created} row${res.created === 1 ? "" : "s"}`, {
            description: [res.skipped ? `${res.skipped} skipped` : "", res.errors.length ? `${res.errors.length} error(s)` : ""].filter(Boolean).join(" · ") || undefined,
          });
        } else {
          toast.error("Nothing imported", { description: res.errors[0] ?? `${res.skipped} skipped` });
        }
        router.refresh();
        setOpen(false); reset();
      } catch (e) {
        toast.error("Import failed", { description: (e as Error).message });
      }
    });
  }

  const preview = parsed?.rows.slice(0, 5) ?? [];

  return (
    <Dialog open={open} onOpenChange={(o) => { setOpen(o); if (!o) reset(); }}>
      <DialogTrigger asChild>
        <Button variant="outline" size={size}>
          <Upload className="h-4 w-4" />
          {label}
        </Button>
      </DialogTrigger>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>
            {description ?? "Upload a CSV. Columns are matched by name — extra columns are ignored."}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-wrap items-center gap-2">
          <input ref={inputRef} type="file" accept=".csv,text/csv" onChange={onFile} className="hidden" id="csv-file" />
          <Button variant="secondary" size="sm" onClick={() => inputRef.current?.click()}>
            <FileUp className="h-4 w-4" /> Choose file
          </Button>
          <Button variant="ghost" size="sm" onClick={downloadTemplate}>
            <Download className="h-4 w-4" /> Download template
          </Button>
          {fileName && <span className="text-xs text-muted-foreground">{fileName}</span>}
        </div>

        {parsed && (
          <div className="space-y-2">
            <p className="text-xs text-muted-foreground">
              Detected <span className="font-medium text-foreground">{parsed.rows.length}</span> row(s),{" "}
              {parsed.headers.length} column(s). Preview:
            </p>
            <div className="max-h-64 overflow-auto rounded-lg border scroll-thin">
              <Table>
                <TableHeader>
                  <TableRow>
                    {parsed.headers.map((h) => (
                      <TableHead key={h} className="whitespace-nowrap">{h}</TableHead>
                    ))}
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {preview.map((r, i) => (
                    <TableRow key={i}>
                      {parsed.headers.map((h) => (
                        <TableCell key={h} className="whitespace-nowrap text-xs">{r[h]}</TableCell>
                      ))}
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
            {parsed.rows.length > 5 && (
              <p className="text-[11px] text-muted-foreground">…and {parsed.rows.length - 5} more.</p>
            )}
          </div>
        )}

        <div className="flex items-center justify-between pt-1">
          <span className="inline-flex items-center gap-1.5 text-[11px] text-muted-foreground">
            {parsed?.rows.length ? <CheckCircle2 className="h-3.5 w-3.5 text-success" /> : <AlertTriangle className="h-3.5 w-3.5" />}
            {parsed?.rows.length ? "Ready to import" : "Choose a CSV file to begin"}
          </span>
          <Button onClick={doImport} disabled={!parsed?.rows.length || pending}>
            {pending ? "Importing…" : `Import ${parsed?.rows.length ?? 0} row${parsed?.rows.length === 1 ? "" : "s"}`}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
