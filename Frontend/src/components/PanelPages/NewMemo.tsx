import React, { useState, useRef, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import { addMemo, updateMemo, deleteMemo } from "../../store/memoSlice";
import boldButton from "../../svgs/bold.svg";
import italicsButton from "../../svgs/italics.svg";
import underlineButton from "../../svgs/underline.svg";
import strikeThroughButton from "../../svgs/strikethrough.svg";
import bulletPointButton from "../../svgs/bullet-point.svg";
import numberedRow from "../../svgs/numbered.svg";
import TextButton from "../../svgs/text.svg";
import deleteButton from "../../svgs/deleteButton.svg";
import backArrow from "../../svgs/backArrow.svg";
import threeDots from "../../svgs/3dots.svg";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

type CustomEditorProps = {
  value?: string;
  onChange?: (value: string) => void;
  placeholder?: string;
  onExport?: () => void;
  onDuplicate?: () => void;
  onShare?: () => void;
  onSave?: () => void;
  onDelete?: () => void;
};

const CustomEditor = ({
  value = "",
  onChange,
  placeholder = "Start typing...",
  onExport,
  onDuplicate,
  onShare,
  onSave,
  onDelete,
}: CustomEditorProps) => {
  const editorRef = useRef<HTMLDivElement>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showEditorMenu, setShowEditorMenu] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);
  const [activeFormats, setActiveFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    strikeThrough: false,
  });

  const colors = [
    "#000000",
    "#E53E3E",
    "#DD6B20",
    "#D69E2E",
    "#38A169",
    "#3182CE",
    "#805AD5",
    "#D53F8C",
    "#718096",
    "#F56565",
  ];

  useEffect(() => {
    if (editorRef.current && value !== editorRef.current.innerHTML) {
      editorRef.current.innerHTML = value;
    }
  }, [value]);

  const updateToolbarState = () => {
    setActiveFormats({
      bold: document.queryCommandState("bold"),
      italic: document.queryCommandState("italic"),
      underline: document.queryCommandState("underline"),
      strikeThrough: document.queryCommandState("strikeThrough"),
    });
  };

  const handleInput = () => {
    if (onChange && editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }

    updateToolbarState();

    const editor = editorRef.current;
    if (!editor) return;

    const scrollIfCaretHidden = () => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;

      const range = selection.getRangeAt(0);
      const rect = range.getBoundingClientRect();

      const footerHeight = 80;
      const viewportHeight = window.innerHeight;

      if (rect.bottom > viewportHeight - footerHeight - 10) {
        const scrollAmount = rect.bottom - (viewportHeight - footerHeight - 20);
        editor.scrollTop += scrollAmount;
      }
    };

    requestAnimationFrame(scrollIfCaretHidden);
  };

  const handleSelectionChange = () => {
    updateToolbarState();
  };

  useEffect(() => {
    document.addEventListener("selectionchange", handleSelectionChange);
    return () => {
      document.removeEventListener("selectionchange", handleSelectionChange);
    };
  }, []);

  const execCommand = (command: string, value?: string) => {
    const selection = window.getSelection();
    const hasSelection = selection && selection.toString().length > 0;

    if (hasSelection) {
      document.execCommand(command, false, value);

      setTimeout(() => {
        if (selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.collapse(false);
          selection.removeAllRanges();
          selection.addRange(range);

          document.execCommand(command, false, value);
        }
        updateToolbarState();
      }, 0);
    } else {
      document.execCommand(command, false, value);
    }

    editorRef.current?.focus();
    handleInput();
  };

  const insertList = (ordered: boolean) => {
    const command = ordered ? "insertOrderedList" : "insertUnorderedList";
    document.execCommand(command, false);
    editorRef.current?.focus();
    handleInput();
  };

  const applyColor = (color: string | undefined) => {
    const selection = window.getSelection();
    const hasSelection = selection && selection.toString().length > 0;

    if (hasSelection) {
      document.execCommand("foreColor", false, color);
      setTimeout(() => {
        if (selection.rangeCount > 0) {
          const range = selection.getRangeAt(0);
          range.collapse(false);
          selection.removeAllRanges();
          selection.addRange(range);
        }
      }, 0);
    } else {
      document.execCommand("foreColor", false, color);
    }

    setShowColorPicker(false);
    editorRef.current?.focus();
    handleInput();
  };

  const formatBlock = (tag: string | undefined) => {
    document.execCommand("formatBlock", false, tag);
    setShowMoreMenu(false);
    editorRef.current?.focus();
    handleInput();
  };

  return (
    <div className="w-full h-full flex flex-col bg-[#FAF6F1]">
      {/* Toolbar */}
      <div className="flex items-center h-[40px] border border-[#E5DDD3] rounded-[10px] px-[4px] bg-[#F3ECE4] mx-2">
        {/* LEFT PART — All formatting buttons */}
        <div className="flex justify-between  flex-1">
          {/* Bold */}
          <button
            onClick={() => execCommand("bold")}
            className={`w-[32px] h-[32px] px-[6px] py-[8px] flex items-center justify-center gap-[6px]
    text-[#0A1423] rounded-[4px] hover:bg-[#EFE8E0] transition-colors cursor-pointer

    ${activeFormats.bold ? "bg-[#D3C8BB]" : ""}`}
            title="Bold (Ctrl+B)"
          >
            <img
              src={boldButton}
              alt="Bold"
              className="w-[16px] h-[16px] pointer-events-none"
            />
          </button>

          {/* Italic */}
          <button
            onClick={() => execCommand("italic")}
            className={`w-[32px] h-[32px] px-[6px] py-[8px] flex items-center justify-center gap-[6px]
    text-[#0A1423] rounded-[4px] hover:bg-[#EFE8E0] transition-colors cursor-pointer

    ${activeFormats.italic ? "bg-[#D3C8BB]" : ""}`}
            title="Italic (Ctrl+I)"
          >
            <img
              src={italicsButton}
              alt="Italic"
              className="w-[16px] h-[16px] pointer-events-none"
            />
          </button>

          {/* Underline */}
          <button
            onClick={() => execCommand("underline")}
            className={`w-[32px] h-[32px] px-[6px] py-[8px] flex items-center justify-center gap-[6px]
    text-[#0A1423] rounded-[4px] hover:bg-[#EFE8E0] transition-colors cursor-pointer

    ${activeFormats.underline ? "bg-[#D3C8BB]" : ""}`}
            title="Underline (Ctrl+U)"
          >
            <img
              src={underlineButton}
              alt="Underline"
              className="w-[16px] h-[16px] pointer-events-none"
            />
          </button>

          {/* Strikethrough */}
          <button
            onClick={() => execCommand("strikeThrough")}
            className={`w-[32px] h-[32px] px-[6px] py-[8px] flex items-center justify-center gap-[6px]
    text-[#0A1423] rounded-[4px] hover:bg-[#EFE8E0] transition-colors cursor-pointer

    ${activeFormats.strikeThrough ? "bg-[#D3C8BB]" : ""}`}
            title="Strikethrough"
          >
            <img
              src={strikeThroughButton}
              alt="Strikethrough"
              className="w-[16px] h-[16px] pointer-events-none"
            />
          </button>

          {/* Bullet List */}
          <button
            onClick={() => insertList(false)}
            className="w-[32px] h-[32px] px-[6px] py-[8px] flex items-center justify-center gap-[6px]
    text-[#0A1423] rounded-[4px] hover:bg-[#EFE8E0] transition-colors cursor-pointer
"
            title="Bullet List"
          >
            <img
              src={bulletPointButton}
              alt="Bullet List"
              className="w-[16px] h-[16px] pointer-events-none"
            />
          </button>

          {/* Numbered List */}
          <button
            onClick={() => insertList(true)}
            className="w-[32px] h-[32px] px-[6px] py-[8px] flex items-center justify-center gap-[6px]
    text-[#0A1423] rounded-[4px] hover:bg-[#EFE8E0] transition-colors cursor-pointer
"
            title="Numbered List"
          >
            <img
              src={numberedRow}
              alt="Numbered List"
              className="w-[16px] h-[16px] pointer-events-none"
            />
          </button>

          {/* Color Picker */}
          <div className="relative">
            <button
              onClick={() => setShowColorPicker(!showColorPicker)}
              className="w-[32px] h-[32px] px-[6px] py-[8px] flex items-center justify-center gap-[6px]
      text-[#0A1423] rounded-[4px] hover:bg-[#EFE8E0] transition-colors cursor-pointer
"
              title="Text Color"
            >
              <svg
                width="16"
                height="16"
                viewBox="0 0 16 16"
                fill="currentColor"
              >
                <path d="M8 2l5 11h-2l-1-2H6l-1 2H3l5-11zm0 3L6.5 9h3L8 5z" />
                <rect x="2" y="14" width="12" height="2" fill="#E53E3E" />
              </svg>
            </button>

            {showColorPicker && (
              <>
                <div
                  className="fixed inset-0 z-[5]"
                  onClick={() => setShowColorPicker(false)}
                />
                <div className="absolute top-10 left-0 bg-white border border-[#D3C8BB] rounded-lg shadow-lg p-2 z-10 grid grid-cols-5 gap-1">
                  {colors.map((color) => (
                    <button
                      key={color}
                      onClick={() => applyColor(color)}
                      className="w-6 h-6 rounded border border-[#D3C8BB] hover:scale-110 transition-transform"
                      style={{ backgroundColor: color }}
                      title={color}
                    />
                  ))}
                </div>
              </>
            )}
          </div>

          {/* More Options */}
          <div className="relative">
            {/* Trigger Button */}
            <button
              onClick={() => setShowMoreMenu(!showMoreMenu)}
              className="
      w-[32px] h-[32px]
      flex items-center justify-center
      rounded-[4px]
      hover:bg-[#EFE8E0]
      transition-all
      cursor-pointer
      p-0
    "
              title="More Options"
            >
              <img
                src={TextButton}
                alt="Text Options"
                className="w-full h-full object-contain pointer-events-none"
              />
            </button>

            {/* Dropdown */}
            {showMoreMenu && (
              <>
                {/* Click-outside overlay */}
                <div
                  className="fixed inset-0 z-[5]"
                  onClick={() => setShowMoreMenu(false)}
                />

                {/* Menu — aligned LEFT like 3-dots menu */}
                <div
                  className="
    absolute 
    right-0
    top-[38px]
    bg-white
    border border-[#D3C8BB]
    rounded-lg
    shadow-lg
    w-[140px]
    py-1
    z-20
  "
                >
                  <button
                    onClick={() => {
                      formatBlock("p");
                      setShowMoreMenu(false);
                    }}
                    className="
            w-full text-left px-3 py-2
            text-[12px] text-[#0A1423]
            hover:bg-[#EFE8E0]
            cursor-pointer
          "
                  >
                    Normal text
                  </button>

                  <button
                    onClick={() => {
                      formatBlock("h1");
                      setShowMoreMenu(false);
                    }}
                    className="
            w-full text-left px-3 py-2
            text-[12px] font-bold text-[#0A1423]
            hover:bg-[#EFE8E0]
            cursor-pointer
          "
                  >
                    Heading 1
                  </button>

                  <button
                    onClick={() => {
                      formatBlock("h2");
                      setShowMoreMenu(false);
                    }}
                    className="
            w-full text-left px-3 py-2
            text-[12px] font-bold text-[#0A1423]
            hover:bg-[#EFE8E0]
            cursor-pointer
          "
                  >
                    Heading 2
                  </button>

                  <button
                    onClick={() => {
                      formatBlock("blockquote");
                      setShowMoreMenu(false);
                    }}
                    className="
            w-full text-left px-3 py-2
            text-[12px] italic text-[#0A1423]
            hover:bg-[#EFE8E0]
            cursor-pointer
          "
                  >
                    Quote
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
        {/* Three Dots Menu */}
        <div className="relative ml-auto flex-shrink-0">
          <button
            onClick={() => setShowEditorMenu(!showEditorMenu)}
            className="w-[32px] h-[32px] flex items-center justify-center rounded-[4px] hover:bg-[#EFE8E0] cursor-pointer
"
          >
            <img src={threeDots} alt="Menu" className="w-[18px] h-[18px]" />
          </button>

          {showEditorMenu && (
            <>
              <div
                className="fixed inset-0 z-[5]"
                onClick={() => setShowEditorMenu(false)}
              />

              <div className="absolute right-0 top-[38px] bg-white border border-[#D3C8BB] rounded-lg shadow-lg w-[140px] py-1 z-20">
                <button
                  onClick={() => {
                    onSave?.();
                    setShowEditorMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-[12px] text-[#0A1423] hover:bg-[#EFE8E0]cursor-pointer
"
                >
                  Save Note
                </button>

                <button
                  onClick={() => {
                    onExport?.();
                    setShowEditorMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-[12px] text-[#0A1423] hover:bg-[#EFE8E0]cursor-pointer
"
                >
                  Export PDF
                </button>

                <button
                  onClick={() => {
                    onDuplicate?.();
                    setShowEditorMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-[12px] text-[#0A1423] hover:bg-[#EFE8E0]cursor-pointer
"
                >
                  Duplicate Note
                </button>

                {/* <button
                  onClick={() => {
                    onShare?.();
                    setShowEditorMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-[12px] text-[#0A1423] hover:bg-[#EFE8E0]"
                >
                  Share Note
                </button> */}

                <button
                  onClick={() => {
                    onDelete?.();
                    setShowEditorMenu(false);
                  }}
                  className="w-full text-left px-3 py-2 text-[12px] text-[#B83B3B] hover:bg-[#EFE8E0]cursor-pointer
"
                >
                  Delete Note
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {/* Editor Area */}
      <div
        ref={editorRef}
        contentEditable
        onInput={handleInput}
        onMouseUp={updateToolbarState}
        onKeyUp={updateToolbarState}
        className="flex-1 px-4 py-3 outline-none overflow-y-auto text-[#0A1423] bg-[#FAF6F1] border-none shadow-none focus:outline-none focus:ring-0"
        style={{
          minHeight: "200px",
          fontFamily: '"Sofia Pro", sans-serif',
          fontSize: "16px",
          lineHeight: "1.6",
        }}
        data-placeholder={placeholder}
        suppressContentEditableWarning
      />

      <style>{`
        [contenteditable]:empty:before {
          content: attr(data-placeholder);
          color: #8C7C6B;
          pointer-events: none;
          position: absolute;
        }
        [contenteditable] h1 {
          font-size: 2em;
          font-weight: bold;
          margin: 0.67em 0;
        }
        [contenteditable] h2 {
          font-size: 1.5em;
          font-weight: bold;
          margin: 0.75em 0;
        }
        [contenteditable] blockquote {
          border-left: 3px solid #D3C8BB;
          padding-left: 1em;
          margin: 1em 0;
          font-style: italic;
          color: #4A5568;
        }
        [contenteditable] ul, [contenteditable] ol {
          padding-left: 2em;
          margin: 0.5em 0;
        }
        [contenteditable] li {
          margin: 0.25em 0;
        }
      `}</style>
    </div>
  );
};

// Wrapper component
type EditorWrapperProps = {
  initialValue?: string;
  onSave?: (content?: string) => void;
  onDelete?: () => void;
  onUpdate?: (content: string) => void;
  onExport?: () => void;
  onDuplicate?: () => void;
  onShare?: () => void;
};

const EditorWrapper = ({
  initialValue = "",
  onSave,
  onDelete,
  onUpdate,
  onExport,
  onDuplicate,
  onShare,
}: EditorWrapperProps) => {
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [content, setContent] = useState(() => {
    if (!initialValue || typeof initialValue !== "string") return "";
    return initialValue.trim();
  });

  const handleContentChange = (newContent: any) => {
    const sanitized =
      newContent && typeof newContent === "string" ? newContent : "";
    setContent(sanitized);

    if (onUpdate) {
      onUpdate(sanitized);
    }
  };

  const handleSave = () => {
    const trimmedContent = content?.trim() || "";

    if (!trimmedContent) {
      setErrorMessage("Cannot save empty note");
      return;
    }

    if (onSave) {
      onSave(trimmedContent);
    }
  };

  const handleDelete = () => {
    if (onDelete) {
      onDelete();
    }
  };

  return (
    <CustomEditor
      value={content}
      onChange={handleContentChange}
      placeholder="Start fresh. Jot your thoughts..."
      onSave={handleSave}
      onDelete={handleDelete}
      onExport={onExport}
      onDuplicate={onDuplicate}
      onShare={onShare}
    />
  );
};

// Main NewMemo Component
const NewMemo: React.FC = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();

  const existingMemo = location.state || null;

  const [title, setTitle] = useState(existingMemo?.title || "Untitled Note");
  const [savedContent, setSavedContent] = useState(existingMemo?.text || "");
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  // Helper to get text preview from HTML
  const getTextPreview = (html: string) => {
    const temp = document.createElement("div");
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || "";
  };

  // ──────────────────────────────────────────
  // SAVE / UPDATE LOGIC
  // ──────────────────────────────────────────
  const handleSave = (content?: string) => {
    const finalContent = content ?? savedContent;

    const updatedMemo = {
      id: existingMemo?.id || Date.now().toString(),
      title: title.trim() || "Untitled Note",
      text: finalContent.trim(),
      date: new Date().toLocaleString(),
    };

    if (existingMemo) {
      dispatch(updateMemo(updatedMemo));
    } else {
      dispatch(addMemo(updatedMemo));
    }

    navigate("/memos");
  };

  // ──────────────────────────────────────────
  // DELETE LOGIC
  // ──────────────────────────────────────────
  const delay = (ms: number) =>
    new Promise((resolve) => setTimeout(resolve, ms));

  const handleDelete = async () => {
    setShowDeleteConfirm(false);

    if (existingMemo?.id) {
      dispatch(deleteMemo(existingMemo.id));
      await delay(200);
    }

    navigate("/memos");
  };

  // ──────────────────────────────────────────
  // EXPORT PDF
  // ──────────────────────────────────────────
  const handleExport = async () => {
    const safeTitle = (title || "note").replace(/[/\\?%*:|"<>]/g, "_");

    const container = document.createElement("div");
    container.innerHTML = savedContent;
    container.style.width = "600px";
    container.style.padding = "20px";
    container.style.fontFamily = "Sofia Pro, sans-serif";
    container.style.fontSize = "16px";
    container.style.lineHeight = "1.6";
    container.style.color = "#0A1423";
    document.body.appendChild(container);

    const canvas = await html2canvas(container, {
      scale: 2,
      useCORS: true,
      backgroundColor: "#ffffff",
    });

    document.body.removeChild(container);

    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "pt", "a4");

    const imgWidth = 555;
    const pageHeight = 792;
    const imgHeight = (canvas.height * imgWidth) / canvas.width;

    let heightLeft = imgHeight;
    let position = 20;

    pdf.addImage(imgData, "PNG", 20, position, imgWidth, imgHeight);
    heightLeft -= pageHeight;

    while (heightLeft > 0) {
      pdf.addPage();
      position = -pageHeight + 20;
      pdf.addImage(imgData, "PNG", 20, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;
    }

    pdf.save(`${safeTitle}.pdf`);
  };

  // ──────────────────────────────────────────
  // DUPLICATE NOTE
  // ──────────────────────────────────────────
  const handleDuplicate = () => {
    const newMemo = {
      id: Date.now().toString(),
      title: (title || "Untitled Note") + " (Copy)",
      text: savedContent,
      date: new Date().toLocaleString(),
    };
    dispatch(addMemo(newMemo));
    navigate("/memos");
  };

  // ──────────────────────────────────────────
  // SHARE NOTE
  // ──────────────────────────────────────────
  const handleShare = () => {
    try {
      navigator.clipboard.writeText(getTextPreview(savedContent));
      // console.log("Copied note text to clipboard for sharing");
      // You can add a toast notification here
    } catch (err) {
      // console.log("Share/copy failed", err);
    }
  };

  // ──────────────────────────────────────────
  // UPDATE CONTENT
  // ──────────────────────────────────────────
  const handleUpdate = (content: string) => {
    setSavedContent(content);
  };

  return (
    <div className="w-full min-h-[100vh] flex flex-col bg-[#FAF6F1] rounded-[16px] relative">
      {/* ─── Header ───────────────────────────── */}
      <div className="flex items-center h-[32px] gap-[10px] mt-[20px] mx-[16px] opacity-100">
        {/* Back Button */}
        <button
          onClick={() => navigate(-1)}
          className="w-[32px] h-[32px] flex items-center justify-center gap-[6px]
          rounded-[40px] border border-[#E5DDD3] bg-[#F3ECE4] p-[8px] cursor-pointer

          hover:bg-[#EFE8E0] active:scale-[0.97] transition-all flex-shrink-0"
          title="Go Back"
        >
          <img
            src={backArrow}
            alt="Back"
            className="w-[16px] h-[16px] pointer-events-none"
          />
        </button>

        {/* Title Input with Bottom Border */}
        <div className="flex-1 border-b border-[#E5DDD3]">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled Note"
            className="w-full h-[31px] px-[8px]
            text-[20px] leading-[140%] font-sofia font-[600] text-[#0A1423]
            bg-transparent outline-none placeholder-[#A0A0A0]"
          />
        </div>
      </div>

      {/* ─── Editor Area ───────────────────────────── */}
      <div className="flex-1 pt-3 bg-[#FAF6F1] overflow-y-auto min-h-0">
        <EditorWrapper
          initialValue={savedContent}
          onSave={handleSave}
          onDelete={() => setShowDeleteConfirm(true)}
          onUpdate={handleUpdate}
          onExport={handleExport}
          onDuplicate={handleDuplicate}
          onShare={handleShare}
        />
      </div>

      {/* ─── Bottom Action Bar ───────────────────────────── */}
      <div className="sticky bottom-0 left-0 right-0 flex justify-between items-center px-4 bg-[#FAF6F1] gap-3">
        {/* Delete Button */}
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="w-[40px] h-[40px] flex items-center justify-center gap-[6px]
          rounded-[8px] border border-[#E5DDD3] bg-[#FCFBFA]
          hover:bg-[#F5F0EA] active:scale-[0.97] transition-all"
          title="Delete"
        >
          <img
            src={deleteButton}
            alt="Delete"
            className="w-[18px] h-[18px] pointer-events-none"
          />
        </button>

        {/* Save Button */}
        <button
          onClick={() => handleSave(savedContent)}
          className="flex-1 w-full max-w-[268px] h-[40px] flex items-center justify-center
          rounded-[8px] px-[24px] bg-[#1A2D47] text-white font-sofia font-[500]
          hover:brightness-110 active:scale-[0.98] transition-all cursor-pointer
"
        >
          Save
        </button>
      </div>

      {/* ─── Confirm Delete Modal ───────────────────────────── */}

      {showDeleteConfirm && (
        <div
          className="fixed inset-0 flex items-center justify-center z-30 bg-black/40"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="mx-auto w-[260px] h-[140px] rounded-[18px] p-4
      flex flex-col justify-between shadow-[0_4px_32px_#26273c79] bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Message */}
            <p className="text-[#0A1423] text-center text-base font-sofia">
              Are you sure you want to delete this note?
            </p>

            {/* Buttons */}
            <div className="flex justify-center space-x-3 ">
              {/* Cancel Button */}
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="px-4 py-2 bg-[#E5DDD3] text-[#0A1423] rounded hover:bg-[#D3C8BB] cursor-pointer
"
              >
                Cancel
              </button>

              {/* Updated Delete Button */}
              <button
                onClick={handleDelete}
                className="px-4 py-2
            bg-[#FDFAF7]
            border border-[#F5A59C]
            text-[#B83B3B]
            rounded hover:bg-[#F9F4F1] cursor-pointer
"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NewMemo;
