import { useRef, useState } from "react";
import { FileText, Paperclip, Trash2, UploadCloud } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { BreakdownAttachment } from "@/types";

interface FileUploadCardProps {
  files: BreakdownAttachment[];
  onChange: (files: BreakdownAttachment[]) => void;
  maxFiles?: number;
}

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024; // 10 MB (matches storage.rules)

export function FileUploadCard({
  files,
  onChange,
  maxFiles = 4,
}: FileUploadCardProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [warning, setWarning] = useState<string | null>(null);

  const handleSelect = (fileList: FileList | null) => {
    if (!fileList) return;
    setWarning(null);

    const validFiles: File[] = [];
    for (const file of Array.from(fileList)) {
      if (file.size >= MAX_FILE_SIZE_BYTES) {
        setWarning(`"${file.name}" exceeds the 10 MB upload limit and was skipped.`);
        continue;
      }
      validFiles.push(file);
    }

    const slotsLeft = Math.max(0, maxFiles - files.length);
    const incoming: BreakdownAttachment[] = validFiles
      .slice(0, slotsLeft)
      .map((file) => ({
        id: `att-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: file.name,
        size: file.size,
        type: file.type,
        url: URL.createObjectURL(file),
        file,
      }));
    onChange([...files, ...incoming]);
  };

  const removeFile = (id: string) => {
    const target = files.find((f) => f.id === id);
    if (target?.url.startsWith("blob:")) {
      URL.revokeObjectURL(target.url);
    }
    onChange(files.filter((f) => f.id !== id));
  };

  const formatBytes = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  return (
    <div className="space-y-3">
      <div
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          e.preventDefault();
          handleSelect(e.dataTransfer.files);
        }}
        className="flex cursor-pointer flex-col items-center justify-center rounded-xl border border-dashed border-[#CBD5E1] bg-[#F8FAFC] px-4 py-5 text-center transition-colors hover:border-[#2563EB] hover:bg-[#EFF6FF]/60"
      >
        <UploadCloud className="mb-2 h-6 w-6 text-[#64748B]" />
        <p className="text-sm font-medium text-[#1E293B]">
          Click to upload or drag & drop
        </p>
        <p className="mt-0.5 text-xs text-[#64748B]">
          Images or PDFs up to 10 MB each (max {maxFiles} files)
        </p>
        <input
          ref={inputRef}
          type="file"
          multiple
          accept="image/*,.pdf"
          className="hidden"
          onChange={(e) => handleSelect(e.target.files)}
        />
      </div>

      {warning && (
        <p className="text-xs text-[#D97706]">{warning}</p>
      )}

      {files.length > 0 && (
        <ul className="space-y-2">
          {files.map((file) => (
            <li
              key={file.id}
              className="flex items-center justify-between rounded-lg border border-[#E2E8F0] bg-[#F8FAFC] px-3 py-2 text-xs"
            >
              <div className="flex items-center gap-2.5 overflow-hidden">
                {file.type.startsWith("image/") ? (
                  <Paperclip className="h-4 w-4 shrink-0 text-[#2563EB]" />
                ) : (
                  <FileText className="h-4 w-4 shrink-0 text-[#64748B]" />
                )}
                <span className="truncate font-medium text-[#1E293B]">
                  {file.name}
                </span>
                <span className="shrink-0 text-[#94A3B8]">
                  ({formatBytes(file.size)})
                </span>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="h-7 w-7 text-[#64748B] hover:text-[#DC2626]"
                onClick={() => removeFile(file.id)}
                aria-label={`Remove ${file.name}`}
              >
                <Trash2 className="h-3.5 w-3.5" />
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
