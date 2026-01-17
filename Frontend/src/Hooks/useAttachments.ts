import { useCallback, useMemo, useRef, useState } from "react";
import { readFileText } from "../utils/readFileText";

export type AttachmentStatus = "pending" | "ready" | "error";

export interface AttachmentItem {
  id: string;
  file: File;
  name: string;
  size: number;
  type: string;
  text: string;
  warning?: string;
  error?: string;
  progress: number;
  status: AttachmentStatus;
}

const TEXT_READABLE_EXTENSIONS = [
  ".txt",
  ".md",
  ".markdown",
  ".json",
  ".csv",
  ".pdf",
];

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function isTextReadableFile(file: File) {
  const lower = file.name.toLowerCase();
  return TEXT_READABLE_EXTENSIONS.some((ext) => lower.endsWith(ext));
}

interface UseAttachmentsOptions {
  maxFiles?: number;
}

export function useAttachments(options?: UseAttachmentsOptions) {
  const [attachments, setAttachments] = useState<AttachmentItem[]>([]);
  const [isDragActive, setIsDragActive] = useState(false);
  const liveRegionRef = useRef<HTMLDivElement | null>(null);

  const announce = useCallback((message: string) => {
    if (!liveRegionRef.current) return;
    liveRegionRef.current.textContent = message;
    setTimeout(() => {
      if (liveRegionRef.current) {
        liveRegionRef.current.textContent = "";
      }
    }, 1000);
  }, []);

  const updateAttachment = useCallback(
    (id: string, patch: Partial<AttachmentItem>) => {
      setAttachments((prev) =>
        prev.map((item) => (item.id === id ? { ...item, ...patch } : item))
      );
    },
    []
  );

  const removeAttachment = useCallback((id: string) => {
    setAttachments((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const clearAttachments = useCallback(() => {
    setAttachments([]);
  }, []);

  const readAttachment = useCallback(
    (file: File, attachmentId: string) => {
      readFileText(file, {
        onProgress: (progress) => updateAttachment(attachmentId, { progress }),
      })
        .then(({ text, warning }) => {
          updateAttachment(attachmentId, {
            status: "ready",
            text,
            warning,
            error: undefined,
            progress: 100,
          });
          if (warning) {
            announce(`${file.name}: ${warning}`);
          }
        })
        .catch((error: Error) => {
          updateAttachment(attachmentId, {
            status: "error",
            error: error.message,
            text: "",
          });
          announce(`${file.name}: ${error.message}`);
        });
    },
    [announce, updateAttachment]
  );

  const addFiles = useCallback(
    (fileList: FileList | File[]) => {
      const files = Array.from(fileList);
      // if (options?.maxFiles) {
      //   const available = Math.max(options.maxFiles - attachments.length, 0);
      //   if (available === 0) {
      //     announce("Attachment limit reached.");
      //     return;
      //   }
      //   files.splice(available);
      // }

      files.forEach((file) => {
        const id = createId();

        setAttachments((prev) => [
          ...prev,
          {
            id,
            file,
            name: file.name,
            size: file.size,
            type: file.type,
            text: "",
            warning: undefined,
            error: undefined,
            progress: 0,
            status: isTextReadableFile(file) ? "pending" : "ready",
          },
        ]);
        if (isTextReadableFile(file)) {
          readAttachment(file, id);
        } else {
          // Non-text files are accepted without preview; mark progress complete.
          updateAttachment(id, { progress: 100 });
        }
      });
    },
    [
      announce,
      attachments.length,
      options?.maxFiles,
      readAttachment,
      updateAttachment,
    ]
  );

  const handleFileInputChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      if (!event.target.files) return;
      addFiles(event.target.files);
      event.target.value = "";
    },
    [addFiles]
  );

  const handleDragOver = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragActive(true);
      event.dataTransfer.dropEffect = "copy";
    },
    []
  );

  const handleDragLeave = useCallback(() => {
    setIsDragActive(false);
  }, []);

  const handleDrop = useCallback(
    (event: React.DragEvent<HTMLDivElement>) => {
      event.preventDefault();
      event.stopPropagation();
      setIsDragActive(false);
      if (!event.dataTransfer.files) return;
      addFiles(event.dataTransfer.files);
    },
    [addFiles]
  );

  const readyAttachments = useMemo(
    () => attachments.filter((item) => item.status === "ready"),
    [attachments]
  );

  return {
    attachments,
    readyAttachments,
    isDragActive,
    liveRegionRef,
    addFiles,
    removeAttachment,
    clearAttachments,
    handleFileInputChange,
    handleDragOver,
    handleDragLeave,
    handleDrop,
  };
}
