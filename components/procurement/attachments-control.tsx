"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { Paperclip, Upload, Trash2, ExternalLink, Loader2 } from "lucide-react";
import { toast } from "sonner";

import { Button } from "@/components/ui/button";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import {
  addAttachmentAction,
  listAttachmentsAction,
  deleteAttachmentAction,
} from "@/app/(app)/procurement/actions";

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

export function AttachmentsControl({
  entityType,
  entityId,
  count = 0,
}: {
  entityType: string;
  entityId: string;
  count?: number;
}) {
  const router = useRouter();
  const [open, setOpen] = React.useState(false);
  const [loaded, setLoaded] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const [items, setItems] = React.useState<AttachmentMeta[]>([]);
  const [pending, startTransition] = React.useTransition();
  const inputRef = React.useRef<HTMLInputElement>(null);

  // Local count reflects uploads/deletes done in this session without a refetch.
  const [localCount, setLocalCount] = React.useState(count);
  React.useEffect(() => setLocalCount(count), [count]);

  const refreshList = React.useCallback(async () => {
    setLoading(true);
    const res = await listAttachmentsAction(entityType, entityId);
    setLoading(false);
    setLoaded(true);
    if (res.ok) {
      setItems(res.attachments as AttachmentMeta[]);
      setLocalCount(res.attachments.length);
    }
  }, [entityType, entityId]);

  function onOpenChange(next: boolean) {
    setOpen(next);
    if (next && !loaded) void refreshList();
  }

  function onPickFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    // allow re-selecting the same file later
    e.target.value = "";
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
          entityType,
          entityId,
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
        setLocalCount((c) => Math.max(0, c - 1));
        router.refresh();
      } else {
        toast.error("Could not remove attachment.");
      }
    });
  }

  return (
    <Popover open={open} onOpenChange={onOpenChange}>
      <PopoverTrigger asChild>
        <Button
          size="sm"
          variant="ghost"
          className="h-8 gap-1.5 px-2 text-muted-foreground"
          aria-label="Attachments"
        >
          <Paperclip className="h-4 w-4" />
          {localCount > 0 && (
            <span className="text-xs tabular-nums">{localCount}</span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-80 p-3">
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-sm font-medium">Attachments</span>
            <span className="text-[11px] text-muted-foreground">Max 8 MB</span>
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
              className="w-full"
              disabled={pending}
              onClick={() => inputRef.current?.click()}
            >
              {pending ? (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              ) : (
                <Upload className="mr-1.5 h-4 w-4" />
              )}
              {pending ? "Uploading…" : "Upload file"}
            </Button>
          </div>

          <div className="max-h-56 space-y-1 overflow-y-auto">
            {loading ? (
              <div className="flex items-center justify-center py-6 text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
              </div>
            ) : items.length === 0 ? (
              <p className="py-4 text-center text-xs text-muted-foreground">
                No files attached yet.
              </p>
            ) : (
              items.map((a) => (
                <div
                  key={a.id}
                  className="flex items-center gap-2 rounded-md border bg-card/40 px-2 py-1.5"
                >
                  <a
                    href={`/api/attachments/${a.id}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="group flex min-w-0 flex-1 items-center gap-1.5"
                    title={a.fileName}
                  >
                    <ExternalLink className="h-3.5 w-3.5 shrink-0 text-muted-foreground group-hover:text-foreground" />
                    <span className="truncate text-xs group-hover:underline">
                      {a.fileName}
                    </span>
                    {a.sizeBytes ? (
                      <span className="shrink-0 text-[10px] text-muted-foreground">
                        {fmtSize(a.sizeBytes)}
                      </span>
                    ) : null}
                  </a>
                  <Button
                    size="icon"
                    variant="ghost"
                    className="h-6 w-6 shrink-0 text-muted-foreground hover:text-destructive"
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
      </PopoverContent>
    </Popover>
  );
}
