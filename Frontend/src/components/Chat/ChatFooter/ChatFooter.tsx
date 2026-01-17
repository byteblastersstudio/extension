import React, { useEffect, useRef, useCallback, useState } from "react";
import AttachmentSvg from "../../../svgs/attachment.svg";
import ChatButtonOnSvg from "../../../svgs/chatButtonOn.svg";
import ChatButtonOffSvg from "../../../svgs/chatButtonOff.svg";
import LogoSvg from "../../../svgs/Logo.svg";
import { AttachmentChip } from "./AttachmentChip";
import { AttachmentItem } from "../../../Hooks/useAttachments";
import { TokenInfo } from "../../../Hooks/useTokenCount";
import { Tooltip } from "../../common/Tooltip";

interface ChatFooterProps {
  value: string;
  textareaRef: React.RefObject<HTMLTextAreaElement | null>;
  onValueChange: (value: string) => void;
  onKeyDown: (event: React.KeyboardEvent<HTMLTextAreaElement>) => void;
  onFocusChange: (isFocused: boolean) => void;
  onPaste: (event: React.ClipboardEvent<HTMLTextAreaElement>) => void;
  onSend: () => void;
  canSend: boolean;
  attachments: AttachmentItem[];
  onRemoveAttachment: (id: string) => void;
  onFileInputChange: (event: React.ChangeEvent<HTMLInputElement>) => void;
  onDrop: (event: React.DragEvent<HTMLDivElement>) => void;
  onDragOver: (event: React.DragEvent<HTMLDivElement>) => void;
  onDragLeave: (event: React.DragEvent<HTMLDivElement>) => void;
  isDragActive: boolean;
  tokenInfo: TokenInfo;
  composerHasFocus: boolean;
}

export const ChatFooter: React.FC<ChatFooterProps> = ({
  value,
  textareaRef,
  onValueChange,
  onKeyDown,
  onFocusChange,
  onPaste,
  onSend,
  canSend,
  attachments,
  onRemoveAttachment,
  onFileInputChange,
  onDrop,
  onDragOver,
  onDragLeave,
  isDragActive,
  tokenInfo,
  composerHasFocus,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const carouselRef = useRef<HTMLDivElement | null>(null);
  const localTextareaRef = useRef<HTMLTextAreaElement | null>(null);
  const [sending, setSending] = useState(false);
  const [showAutonomousPrompt, setShowAutonomousPrompt] = useState(false);
  const [isAutonomousEnabled, setIsAutonomousEnabled] = useState(false);

  const triggerPageActivationIndicator = useCallback(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
      return;
    }

    chrome.runtime.sendMessage(
      { type: "TRIGGER_PAGE_ACTIVATION_INDICATOR" },
      () => {
        const error = chrome.runtime.lastError;
        if (error) {
          console.debug(
            "Unable to trigger page activation indicator via background:",
            error.message
          );
        }
      }
    );
  }, []);

  useEffect(() => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) return;
    chrome.storage.local.get(["autonomousModeEnabled"], (res) => {
      if (chrome.runtime?.lastError) {
        console.debug(
          "autonomousModeEnabled read error",
          chrome.runtime.lastError.message
        );
        return;
      }
      if (res.autonomousModeEnabled !== undefined) {
        setIsAutonomousEnabled(Boolean(res.autonomousModeEnabled));
      }
    });

    const handleStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area !== "local") return;
      if (changes.autonomousModeEnabled) {
        setIsAutonomousEnabled(changes.autonomousModeEnabled.newValue === true);
      }
    };

    chrome.storage.onChanged.addListener(handleStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(handleStorageChange);
    };
  }, []);

  useEffect(() => {
    if (textareaRef?.current == null && localTextareaRef.current) {
      (textareaRef as any).current = localTextareaRef.current;
    }
  }, [textareaRef]);

  const handleAttachmentClick = () => fileInputRef.current?.click();

  const scrollCarousel = (dir: "left" | "right") => {
    const c = carouselRef.current;
    if (!c) return;
    const off = Math.max(c.clientWidth * 0.7, 120);
    c.scrollBy({ left: dir === "left" ? -off : off, behavior: "smooth" });
  };

  const syncHeight = useCallback(() => {
    const ta = textareaRef?.current || localTextareaRef.current;
    if (!ta) return;
    ta.style.height = "auto";
    ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
  }, [textareaRef]);

  useEffect(() => {
    syncHeight();
  }, [value, attachments.length, syncHeight]);

  useEffect(() => {
    if (!sending) return;
    if ((value == null || value.trim() === "") && attachments.length === 0) {
      const t = setTimeout(() => setSending(false), 220);
      return () => clearTimeout(t);
    }
  }, [value, attachments.length, sending]);

  const handleAutonomousConfirm = (enable: boolean) => {
    if (typeof chrome === "undefined" || !chrome.storage?.local) {
      setIsAutonomousEnabled(enable);
      setShowAutonomousPrompt(false);
      return;
    }

    chrome.storage.local.set({ autonomousModeEnabled: enable }, () => {
      if (chrome.runtime?.lastError) {
        console.debug(
          "autonomousModeEnabled write error",
          chrome.runtime.lastError.message
        );
      }
      setIsAutonomousEnabled(enable);
      setShowAutonomousPrompt(false);
    });
  };

  const renderAutonomousPrompt = () => {
    const isEnabling = !isAutonomousEnabled;
    return (
      <div className="flex flex-col w-[300px] justify-center text-center rounded-xl bg-[#FDFAF7] border border-[#E5DDD3] p-4">
        <p className="text-[15px] text-black font-semibold">
          {isEnabling
            ? "Are you sure you want to enable Autonomous Mode?"
            : "Turn off Autonomous Mode?"}
        </p>
        <p className="text-[12px] text-[#8E8378] font-medium px-4">
          {isEnabling
            ? "You can always disable this mode in the sidebar or settings."
            : "Automation and auto-alerts will pause."}
        </p>
        <div className="flex justify-between mt-5 mx-3">
          <button
            className="text-black bg-[#FDFAF7] px-9 py-2 font-semibold border border-[#E5DDD3] rounded-lg hover:cursor-pointer"
            onClick={() => setShowAutonomousPrompt(false)}
          >
            Cancel
          </button>
          <button
            className={`text-white font-semibold px-9 py-2 rounded-lg hover:cursor-pointer ${
              isEnabling ? "bg-[#1A2D47]" : "bg-[#D1493E]"
            }`}
            onClick={() => handleAutonomousConfirm(isEnabling)}
          >
            {isEnabling ? "Turn On" : "Turn Off"}
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      className="relative w-full"
      onDrop={onDrop}
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
    >
      {/* Drag overlay */}
      {isDragActive && (
        <div className="absolute inset-0 z-20 rounded-2xl border-2 border-dashed border-[#d6983b] bg-[#fff7ed]/80 backdrop-blur-sm text-center text-sm font-medium text-[#7b6046] flex items-center justify-center">
          <div>
            <p>Drop files to attach</p>
            <p className="text-xs text-[#b08960]">
              Supported: .txt .md .json .csv .pdf
            </p>
          </div>
        </div>
      )}

      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept=".txt,.md,.markdown,.json,.csv,.pdf"
        className="hidden"
        onChange={onFileInputChange}
      />

      {/* Bubble */}
      <div
        className={`rounded-[12px] bg-[#FCFBFA] px-3 pt-3 pb-0 border transition-all ${
          composerHasFocus
            ? "flowing-border-container shadow-[0_6px_18px_-6px_#00000030]"
            : "border-[#E5DDD3] shadow-[0_3px_10px_-3px_#00000020]"
        }`}
      >
        {/* Attachments row */}
        {attachments.length > 0 && (
          <div className="mb-3 rounded-xl bg-white/40 p-2">
            <div className="relative">
              <div
                ref={carouselRef}
                className="flex gap-2 overflow-x-auto pb-1 snap-x snap-mandatory"
              >
                {attachments.map((a) => (
                  <div key={a.id} className="snap-start">
                    <AttachmentChip
                      attachment={a}
                      onRemove={onRemoveAttachment}
                    />
                  </div>
                ))}
              </div>

              {attachments.length > 2 && (
                <>
                  <button
                    className="absolute left-0 top-1/2 -translate-y-1/2 bg-white/90 p-1.5 rounded-full shadow text-[#5f4530]"
                    onClick={() => scrollCarousel("left")}
                  >
                    ‹
                  </button>
                  <button
                    className="absolute right-0 top-1/2 -translate-y-1/2 bg-white/90 p-1.5 rounded-full shadow text-[#5f4530]"
                    onClick={() => scrollCarousel("right")}
                  >
                    ›
                  </button>
                </>
              )}
            </div>
          </div>
        )}

        <div className="relative w-full">
          <div className="w-full pb-[56px]">
            <textarea
              ref={(el) => {
                localTextareaRef.current = el;
                if (textareaRef) (textareaRef as any).current = el;
              }}
              rows={1}
              value={value}
              onChange={(e) => {
                onValueChange(e.target.value);
                requestAnimationFrame(syncHeight);
              }}
              onKeyDown={onKeyDown}
              onPaste={onPaste}
              onFocus={() => onFocusChange(true)}
              onBlur={() => onFocusChange(false)}
              placeholder="Ask me anything: incidents, logs, risks etc."
              className="chat-input w-full resize-none overflow-y-auto bg-[#FCFBFA] text-[14px] font-light font-sofiapro text-[#1F2126] placeholder-[#B7AB9E] outline-none leading-relaxed min-h-[40px] max-h-[160px]"
              style={{ transition: "height 160ms ease" }}
            />
          </div>

          {/* Toolbar pinned to bottom inside the bubble */}
          <div className="absolute left-0 right-0 bottom-2 flex items-center justify-between h-[40px]">
            <Tooltip text="Attachment" placement="top">
              <button
                type="button"
                onClick={handleAttachmentClick}
                aria-label="Attach supporting files"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F3ECE4] text-[#7b6046] hover:bg-[#f5efe6] hover:shadow-sm hover:cursor-pointer transition"
              >
                <img src={AttachmentSvg} className="h-5 w-4" />
              </button>
            </Tooltip>

            <div className="flex items-center gap-2">
              <Tooltip text="Autonomous Mode" placement="top">
                <button
                  type="button"
                  aria-label="Autonomous mode dialog"
                  onClick={() => {
                    triggerPageActivationIndicator();
                    handleAutonomousConfirm(!isAutonomousEnabled);
                    // setShowAutonomousPrompt(true);
                  }}
                  className={`autonomous-button ${isAutonomousEnabled ? "glow-green" : "glow-red"}
                    flex flex-col items-center justify-center
                    w-full h-11  p-1.5 rounded-lg transition-colors hover:cursor-pointer
                  `}
                >
                  <img
                    src={LogoSvg}
                    alt="Autonomous Mode"
                    className="w-5 h-5 autonomous-icon"
                  />
                </button>
              </Tooltip>
              <button
                type="button"
                onClick={onSend}
                disabled={!canSend}
                aria-label="Send message"
                title={
                  tokenInfo.isOverLimit
                    ? "Message exceeds token limit"
                    : "Send message"
                }
                className={`relative inline-flex items-center justify-center transition-opacity`}
                style={{ background: "transparent", padding: 0 }}
              >
                <img
                  src={canSend ? ChatButtonOnSvg : ChatButtonOffSvg}
                  className="h-11"
                />
              </button>
            </div>
          </div>
        </div>

        {/* {tokenInfo.isOverLimit && (
          <p className="mt-2 text-sm text-[#d6615c]" role="alert">
            Your message exceeds the maximum token limit. Remove some content or
            attachments to continue.
          </p>
        )} */}
      </div>

      {showAutonomousPrompt && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ backgroundColor: "#00000033" }}
        >
          {renderAutonomousPrompt()}
        </div>
      )}

      <style>
        {`
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }
    .custom-scrollbar { scrollbar-width: none; scrollbar-color: #353B52 #23243A; }

    .autonomous-button {
    position: relative;
    overflow: visible; /* Changed to visible so glow can spread slightly */
    }

   .autonomous-icon {
    position: relative;
    z-index: 2;
    transition: all 0.3s ease;
  }

  .autonomous-button::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    z-index: 0; /* Behind the icon */
    animation: borderGlow 2s ease-in-out infinite;
  }

  /* --- NEW COLOR LOGIC --- */

  /* Red Glow (OFF state) */
  .autonomous-button.glow-red::before {
    background: radial-gradient(circle, rgba(209, 73, 62, 0.6) 0%, rgba(209, 73, 62, 0) 70%);
    box-shadow: 0 0 10px rgba(209, 73, 62, 0.3);
  }

  /* Green Glow (ON state) */
  .autonomous-button.glow-green::before {
    background: radial-gradient(circle, rgba(34, 197, 94, 0.6) 0%, rgba(34, 197, 94, 0) 70%);
    box-shadow: 0 0 10px rgba(34, 197, 94, 0.3);
  }

  @keyframes borderGlow {
    0% {
      width: 0px;
      height: 0px;
      opacity: 0.8;
    }
    50% {
      width: 45px; /* Adjust size of glow */
      height: 45px;
      opacity: 0.4;
    }
    100% {
      width: 55px; /* Fade out larger */
      height: 55px;
      opacity: 0;
    }
  }

  .autonomous-button:hover .autonomous-icon {
    filter: drop-shadow(0 0 8px rgba(26, 45, 71, 0.6));
  }
`}
      </style>
    </div>
  );
};
