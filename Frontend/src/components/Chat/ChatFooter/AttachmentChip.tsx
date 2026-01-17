import { X } from "lucide-react";
import { AttachmentItem } from "../../../Hooks/useAttachments";

interface AttachmentChipProps {
  attachment: AttachmentItem;
  onRemove: (id: string) => void;
}

function formatSize(bytes: number) {
  if (bytes === 0) return "0 B";
  const units = ["B", "KB", "MB", "GB"];
  const index = Math.floor(Math.log(bytes) / Math.log(1024));
  const value = bytes / Math.pow(1024, index);
  return `${value.toFixed(index === 0 ? 0 : 1)} ${units[index]}`;
}

function getExtension(name: string) {
  const parts = name.split(".");
  if (parts.length < 2) return "FILE";
  return parts.pop()?.toUpperCase() || "FILE";
}

export const AttachmentChip: React.FC<AttachmentChipProps> = ({
  attachment,
  onRemove,
}) => {
  const { id, name, size, status, progress, warning, error } = attachment;
  const isError = status === "error";
  const isPending = status === "pending";
  const extension = getExtension(name);

  return (
    <div
      role="listitem"
      aria-label={`${name} attachment`}
      className={`group relative h-20 w-24 shrink-0 overflow-hidden rounded-2xl border bg-[#F3ECE4] shadow-sm transition hover:shadow-lg ${
        isError ? "border-[#d6615c]" : "border-[#eadfce]"
      }`}
    >
      <div className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center">
        <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#f3ece4] text-[10px] font-semibold text-[#7b6046]">
          {extension}
        </div>
        <p className="line-clamp-2 text-[10px] font-medium text-[#2d2013]">
          {name}
        </p>
        <span className="text-[9px] uppercase tracking-wide text-[#8b775f]">
          {formatSize(size)}
        </span>
      </div>
      {isPending && (
        <div className="absolute inset-x-0 bottom-0 h-1.5 overflow-hidden bg-[#f0e7db]">
          <div
            className="h-full bg-[#d6983b] transition-all"
            style={{ width: `${progress}%` }}
            aria-label="Reading attachment"
          />
        </div>
      )}
      {(warning || error) && (
        <div
          className={`absolute left-1.5 top-1.5 rounded-full px-1.5 py-0.5 text-[9px] font-semibold uppercase tracking-wide ${
            error
              ? "bg-[#fff2f0] text-[#d6615c]"
              : "bg-[#fff7ed] text-[#b4821f]"
          }`}
        >
          {error ? "Error" : "Warning"}
        </div>
      )}
      <button
        type="button"
        className="absolute right-1.5 top-1.5 inline-flex h-5 w-5 items-center justify-center rounded-full bg-white/95 text-[#051c36] opacity-0 transition hover:bg-white group-hover:opacity-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#d6983b] z-10"
        onClick={() => onRemove(id)}
        aria-label={`Remove attachment ${name}`}
      >
        <X size={10} />
      </button>
      <div className="pointer-events-none absolute inset-0 rounded-2xl bg-[#051c36]/85 opacity-0 transition group-hover:opacity-100">
        <div className="flex h-full flex-col justify-center gap-1 px-2 text-left text-[10px] text-white">
          <p className="line-clamp-2 font-semibold">{name}</p>
          <p className="text-white/80">{formatSize(size)}</p>
          {warning && !error && <p className="text-[#f1c27d]">{warning}</p>}
          {error && <p className="text-[#f0938f]">{error}</p>}
        </div>
      </div>
    </div>
  );
};
