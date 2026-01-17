import { ApiResponse } from "../../store/interfaces";

export class chatmethods { 
 sendMessage = (message: object): Promise<ApiResponse> => {
  return new Promise((resolve, reject) => {
    if (!chrome || !chrome.runtime || !chrome.runtime.id) {
      return reject(
        new Error(
          "Chrome runtime is not available. This must be run in an extension context."
        )
      );
    }

    chrome.runtime.sendMessage(message, (response: ApiResponse) => {
      if (chrome.runtime.lastError) {
        return reject(chrome.runtime.lastError);
      }
      if (response && response.success === false) {
        return reject(
          new Error(
            response.error ||
              "An unknown error occurred in the background script."
          )
        );
      }
      resolve(response);
    });
  });
};

 decodeUtfEmojis =(text: string) => {
  try {
    let decoded = text.replace(/\\u[0-9a-fA-F]{4}/g, (match) => {
      const codePoint = parseInt(match.slice(2), 16);
      return String.fromCharCode(codePoint);
    });

    if (decoded.includes("ð") || decoded.includes("\u0000")) {
      try {
        decoded = decodeURIComponent(escape(decoded));
      } catch (e) {
        decoded = new TextDecoder("utf-8", {
          ignoreBOM: true,
          fatal: false,
        }).decode(
          new Uint8Array([...decoded].map((char) => char.charCodeAt(0)))
        );
      }
    }

    return decoded;
  } catch (error) {
    return text;
  }
}

  extractAnswer= (raw: string) => {
  const parts = raw.split(/Answer:\s*/);
  const answer =
    parts.length > 1 ? parts.slice(1).join("Answer:").trim() : raw.trim();

  const noLeadingFence = answer.replace(/^```(?:\w*\n)?\s*/, "");
  const noTrailingFence = noLeadingFence.replace(/\s*```$/, "");

  return this.decodeUtfEmojis(noTrailingFence.trim());
}

  formatTime = (ts?: number) => {
  if (!ts) return "";
  const date = new Date(ts);
  return date.toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
};

 serializeFilesForMessage = (
    files: File[]
  ): Promise<{ name: string; type: string; buffer: number[] }[]> => {
    const filePromises = files.map((file) => {
      return new Promise<{ name: string; type: string; buffer: number[] }>(
        (resolve, reject) => {
          const reader = new FileReader();
          reader.readAsArrayBuffer(file);
          reader.onload = () => {
            const buffer = reader.result as ArrayBuffer;
            const byteArray = new Uint8Array(buffer);
            resolve({
              name: file.name,
              type: file.type,
              buffer: Array.from(byteArray),
            });
          };
          reader.onerror = (error) => reject(error);
        }
      );
    });
    return Promise.all(filePromises);
  };


  

}
