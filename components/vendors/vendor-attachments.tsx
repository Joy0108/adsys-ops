"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import {
  Upload,
  Trash2,
  ExternalLink,
  Loader2,
  FileText,
} from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  addAttachmentAction,
  listAttachmentsAction,
  deleteAttachmentAction,
} from "@/app/(app)/vendors/actions";

const MAX_BYTES = 8 * 1024 * 1024; // 8 MB

type AttachmentMeta = {
  id: string;
  fileName: string;
  mimeType: string | null;
  sizeBytes: number | null;
  createdAt: Date | string;
};

function fmtSize(bytes: number | null | undefined) {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function VendorAttachments({ vendorId }: { vendorId: string }) {
  const router = useRouter();
  const [loading, setLoading] = React.useState(true);
  const [items, setItems] = React.useState<AttachmentMeta[]>([]);
  const [pending, startTransition] = React.useTransition();
  const inputRef = React.useRef<HTMLInputElement>(null);

  const refreshList = React.useCallback(async () => {
    setLoading(true);
    const res = await listAttachmentsAction("vendor", vendorId);
    setLoading(false);
    if (res.ok) setItems(res.attachments as AttachmentMeta[]);
  }, [vendorId]);

  React.useEffect(() => {
    void refreshList();
  }, [refreshList]);

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = ""; // allow re-selecting the same file later
    if (!file) return;
    if (file.size > MAX_BYTES) {
      toast.error("File too large (max 8 MB).");
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => toast.error("Could not read that file.");
    reader.onload = () => {
      const dataUrl = String(reader.result ?? "");
      if (!dataUrl) {
        toast.error("Could not read that file.");
        return;
      }
      startTransition(async () => {
        const res = await addAttachmentAction({
          entityType: "vendor",
          entityId: vendorId,
          fileName: file.name,
          mimeType: file.type || null,
          sizeBytes: file.size,
          dataUrl,
        });
        if (res.ok) {
          toast.success(`Attached “${file.name}”.`);
          await refreshList();
          router.refresh();
        } else {
          toast.error(res.error ?? "Could not upload file.");
        }
      });
    };
    reader.readAsDataURL(file);
  }

  function remove(a: AttachmentMeta) {
    startTransition(async () => {
      const res = await deleteAttachmentAction(a.id);
      if (res.ok) {
        toast.success("Attachment removed.");
        setItems((prev) => prev.filter((x) => x.id !== a.id));
        router.refresh();
      } else {
        toast.error("Could not remove attachment.");
      }
    });
  }

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-medium">
            Quotations, negotiations and documents
          </p>
          <p className="text-[11px] text-muted-foreground">Max 8 MB per file</p>
        </div>
        <div>
          <input
            ref={inputRef}
            type="file"
            className="hidden"
            onChange={onPickFile}
          />
          <Button
            size="sm"
            variant="outline"
            disabled={pending}
            onClick={() => inputRef.current?.click()}
          >
            {pending ? (
              <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
            ) : (
              <Upload className="mr-1.5 h-4 w-4" />
            )}
            {pending ? "Uploading…" : "Upload"}
          </Button>
        </div>
      </div>

      <div className="space-y-1.5">
        {loading ? (
          <div className="flex items-center justify-center py-6 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" />
          </div>
        ) : items.length === 0 ? (
          <p className="rounded-lg border border-dashed bg-card/30 py-6 text-center text-xs text-muted-foreground">
            No documents attached yet.
          </p>
        ) : (
          items.map((a) => (
            <div
              key={a.id}
              className="flex items-center gap-2 rounded-lg border bg-card/40 px-3 py-2"
            >
              <FileText className="h-4 w-4 shrink-0 text-muted-foreground" />
              <a
                href={`/api/attachments/${a.id}`}
                target="_blank"
                rel="noopener noreferrer"
                className="group flex min-w-0 flex-1 items-center gap-1.5"
                title={a.fileName}
              >
                <span className="truncate text-sm group-hover:underline">
                  {a.fileName}
                </span>
                <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
                {a.sizeBytes ? (
                  <span className="shrink-0 text-[10px] text-muted-foreground">
                    {fmtSize(a.sizeBytes)}
                  </span>
                ) : null}
              </a>
              <Button
                size="icon"
                variant="ghost"
                className="h-7 w-7 shrink-0 text-muted-foreground hover:text-destructive"
                disabled={pending}
                onClick={() => remove(a)}
                aria-label={`Delete ${a.fileName}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
