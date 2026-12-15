"use client";

import { useRef, useState } from "react";
import { FileText, Loader2, Paperclip, X } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import type { OrderAttachment } from "@/lib/types";
import { hasEnvVars } from "@/lib/utils";

const MAX_FILES = 5;
const MAX_FILE_SIZE = 10 * 1024 * 1024; // 10MB
const ALLOWED_EXTENSIONS = new Set([
  "png",
  "jpg",
  "jpeg",
  "webp",
  "gif",
  "pdf",
  "doc",
  "docx",
  "xls",
  "xlsx",
  "ppt",
  "pptx",
  "zip",
]);
const ACCEPTED_TYPES =
  ".png,.jpg,.jpeg,.webp,.gif,.pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip";

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function FileAttachmentPicker({
  files,
  onChange,
  compact = false,
}: {
  files: OrderAttachment[];
  onChange: (next: OrderAttachment[]) => void;
  compact?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSelectFiles = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files ?? []);
    e.target.value = "";
    if (!selected.length) return;

    setError(null);
    if (files.length + selected.length > MAX_FILES) {
      setError(`Tối đa ${MAX_FILES} tệp đính kèm mỗi đơn.`);
      return;
    }

    for (const file of selected) {
      const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
      if (!ALLOWED_EXTENSIONS.has(ext)) {
        setError(
          `Định dạng tệp "${file.name}" không được hỗ trợ. Chỉ nhận ảnh, PDF, Word, Excel, PowerPoint, ZIP.`,
        );
        return;
      }
      if (file.size > MAX_FILE_SIZE) {
        setError(`Tệp "${file.name}" vượt quá giới hạn 10MB.`);
        return;
      }
    }

    if (!hasEnvVars) {
      setError("Chế độ xem thử chưa bật Supabase Storage để tải tệp.");
      return;
    }

    setUploading(true);
    try {
      const supabase = createClient();
      const uploaded: OrderAttachment[] = [];

      for (const file of selected) {
        const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "_");
        const path = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}-${safeName}`;
        const { error: uploadErr } = await supabase.storage
          .from("order-attachments")
          .upload(path, file, { upsert: false });

        if (uploadErr) {
          throw new Error(
            `Không thể tải tệp "${file.name}" (${uploadErr.message}).`,
          );
        }

        const { data: pub } = supabase.storage
          .from("order-attachments")
          .getPublicUrl(path);

        uploaded.push({
          name: file.name,
          url: pub.publicUrl,
          size: file.size,
        });
      }

      onChange([...files, ...uploaded]);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Tải tệp thất bại. Vui lòng thử lại.",
      );
    } finally {
      setUploading(false);
    }
  };

  const removeFile = (url: string) => {
    onChange(files.filter((f) => f.url !== url));
  };

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button
          type="button"
          disabled={uploading || files.length >= MAX_FILES}
          onClick={() => inputRef.current?.click()}
          className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-dashed border-[var(--brand-a4)]/50 bg-white/[0.04] px-3.5 py-2 text-xs font-semibold text-[var(--brand-a4)] transition-colors hover:border-[var(--brand-a4)] hover:bg-white/[0.08] disabled:opacity-50"
        >
          {uploading ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Đang tải tệp lên...</span>
            </>
          ) : (
            <>
              <Paperclip className="h-4 w-4" />
              <span>
                Đính kèm tài liệu ({files.length}/{MAX_FILES})
              </span>
            </>
          )}
        </button>

        {!compact && (
          <span className="text-[11px] text-[var(--brand-mu)]">
            Ảnh, PDF, Word, Excel, PowerPoint, ZIP (≤ 10MB/tệp)
          </span>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        multiple
        accept={ACCEPTED_TYPES}
        onChange={handleSelectFiles}
        className="hidden"
      />

      {error && <p className="text-xs font-medium text-red-300">{error}</p>}

      {files.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {files.map((file) => (
            <div
              key={file.url}
              className="inline-flex max-w-full items-center gap-1.5 rounded-xl border border-[var(--brand-line)] bg-white/[0.06] px-2.5 py-1.5 text-xs text-white"
            >
              <FileText className="h-3.5 w-3.5 shrink-0 text-[var(--brand-a4)]" />
              <span className="max-w-[160px] truncate font-medium">
                {file.name}
              </span>
              <span className="text-[10px] text-[var(--brand-mu)]">
                ({formatFileSize(file.size)})
              </span>
              <button
                type="button"
                aria-label={`Gỡ tệp ${file.name}`}
                onClick={() => removeFile(file.url)}
                className="ml-0.5 rounded p-0.5 text-[var(--brand-mu)] hover:bg-red-500/20 hover:text-red-300"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
