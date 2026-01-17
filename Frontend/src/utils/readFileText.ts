export interface ReadFileOptions {
  onProgress?: (percent: number) => void;
}

export interface ReadFileResult {
  text: string;
  warning?: string;
}

const PDF_MIME_TYPES = ["application/pdf"];

const SUPPORTED_TEXT_MIME_TYPES = new Set([
  "text/plain",
  "text/markdown",
  "text/csv",
  "application/json",
  "text/json",
  "text/x-csv",
]);

function isPdf(file: File): boolean {
  if (PDF_MIME_TYPES.includes(file.type)) {
    return true;
  }
  return file.name.toLowerCase().endsWith(".pdf");
}

function isTextLike(file: File): boolean {
  if (SUPPORTED_TEXT_MIME_TYPES.has(file.type)) {
    return true;
  }
  const lower = file.name.toLowerCase();
  return [".txt", ".md", ".markdown", ".json", ".csv"].some((ext) =>
    lower.endsWith(ext)
  );
}

/**
 * Reads file contents as UTF-8 text. PDFs are not parsed but instead resolve with a warning.
 * Progress callback emits percentage (0-100) whenever the browser reports progress.
 */
export function readFileText(
  file: File,
  options?: ReadFileOptions
): Promise<ReadFileResult> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onerror = () => reject(new Error("Failed to read file."));

    reader.onprogress = (event) => {
      if (!options?.onProgress || !event.lengthComputable) {
        return;
      }
      const percent = Math.round((event.loaded / event.total) * 100);
      options.onProgress(percent);
    };

    reader.onload = () => {
      if (isPdf(file)) {
        options?.onProgress?.(100);
        resolve({
          text: "",
          warning: "",
        });
        return;
      }

      if (!isTextLike(file)) {
        options?.onProgress?.(100);
        reject(new Error("Unsupported file type."));
        return;
      }

      const result = typeof reader.result === "string" ? reader.result : "";
      options?.onProgress?.(100);
      resolve({ text: result });
    };

    if (isPdf(file)) {
      reader.readAsArrayBuffer(file);
    } else if (isTextLike(file)) {
      reader.readAsText(file);
    } else {
      reader.readAsArrayBuffer(file);
    }
  });
}
