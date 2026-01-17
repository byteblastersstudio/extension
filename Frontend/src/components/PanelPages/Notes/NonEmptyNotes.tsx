import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import threeDots from "../../../svgs/3dots.svg";
import modifiedButton from "../../../svgs/calendar1.svg";
import {
  addMemo,
  deleteMemo,
  loadMemos,
  selectMemos,
} from "../../../store/memoSlice";
import addButton from "../../../svgs/addButton.svg";
import jsPDF from "jspdf";
import html2canvas from "html2canvas";

const NonEmptyNotes: React.FC = () => {
  const dispatch = useDispatch();
  const memos = useSelector(selectMemos);
  const navigate = useNavigate();
  const [searchTerm, setSearchTerm] = useState("");
  const [user, setUser] = useState<any>(null);

  // <-- menu state moved to top level (fixes the hooks-in-loop bug)
  const [openMenuId, setOpenMenuId] = useState<string | null>(null);

  // Load memos
  useEffect(() => {
    if (memos.length === 0) {
      chrome.storage.local.get(["memos"], (result) => {
        if (result.memos) dispatch(loadMemos(result.memos));
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []); // run once on mount
  useEffect(() => {
    chrome.storage.local.get(["user"], (result) => {
      if (result.user) {
        setUser(result.user);
      }
    });
  }, []);

  // Sync memos with storage
  useEffect(() => {
    chrome.storage.local.set({ memos });
  }, [memos]);

  const handleDeleteMemo = (id: string) => {
    dispatch(deleteMemo(id));
    // close any open menu for the deleted memo
    setOpenMenuId((cur) => (cur === id ? null : cur));
    // navigate("/memos");
  };

  const filteredMemos = memos.filter((memo) =>
    memo.text.toLowerCase().includes(searchTerm.toLowerCase())
  );

  const getTextPreview = (html: string) => {
    const temp = document.createElement("div");
    temp.innerHTML = html;
    return temp.textContent || temp.innerText || "";
  };

  const toggleMenu = (id: string) => {
    setOpenMenuId((cur) => (cur === id ? null : id));
  };

  const duplicateNote = (memo: any) => {
    const newMemo = {
      ...memo,
      id: Date.now().toString(),
      date: new Date().toLocaleString(),
      title: (memo.title || "Untitled Note") + " (Copy)",
    };
    dispatch(addMemo(newMemo));
    setOpenMenuId(null);
  };

  //   const exportNote = (memo: any) => {
  //     const blob = new Blob([memo.text], { type: "text/plain" });
  //     const link = document.createElement("a");
  //     link.href = URL.createObjectURL(blob);
  //     link.download = `${(memo.title || "note").replace(/[/\\?%*:|"<>]/g, "_")}.txt`;
  //     link.click();
  //     setOpenMenuId(null);
  //   };

  const exportNote = async (memo: any) => {
    const safeTitle = (memo.title || "note").replace(/[/\\?%*:|"<>]/g, "_");

    // Create a temporary container to render HTML exactly as the editor does
    const container = document.createElement("div");
    container.innerHTML = memo.text;
    container.style.width = "600px"; // same as your editor width
    container.style.padding = "20px";
    container.style.fontFamily = "Sofia Pro, sans-serif";
    container.style.fontSize = "16px";
    container.style.lineHeight = "1.6";
    container.style.color = "#0A1423";
    document.body.appendChild(container);

    // Convert to canvas
    const canvas = await html2canvas(container, {
      scale: 2, // high clarity
      useCORS: true,
      backgroundColor: "#ffffff",
    });

    document.body.removeChild(container);

    const imgData = canvas.toDataURL("image/png");
    const pdf = new jsPDF("p", "pt", "a4");

    const imgWidth = 555; // A4 minus margins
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

    setOpenMenuId(null);
  };

  const shareNote = (memo: any) => {
    // placeholder share implementation — you can wire this up to your share flow
    // e.g. navigator.share(...) in supported environments or copy to clipboard
    try {
      navigator.clipboard.writeText(getTextPreview(memo.text));
      // Show temporary UI / toast if you have one — here we just console
      // console.log("Copied note text to clipboard for sharing");
    } catch (err) {
      console.log("Share/copy failed", err);
    }
    setOpenMenuId(null);
  };

  return (
    <div className="flex relative w-full h-[744px] rounded-[16px] border border-[#D3C8BB] bg-[#FAF6F1] p-4">
      {/* ─── Header Section ─────────────────────────────── */}
      <div className="absolute top-[20px] left-4 right-4 flex flex-col gap-[12px]">
        {/* Title + Button */}
        <div className="flex items-center justify-between">
          <p className="font-sofia font-[600] text-[24px] text-[#0A1423]">
            Notes
          </p>

          <button
            onClick={() => navigate("/newmemo")}
            className="w-[101px] h-[32px] min-h-[32px] max-h-[32px]
  flex items-center justify-center gap-[6px]
  rounded-[6px] px-[14px] py-[6px]
  font-sofia font-[500] text-[13px] leading-[110%] text-[#FCFBFA] text-center
  bg-[#1A2D47] opacity-100
  hover:brightness-110 active:scale-[0.98]
  transition-all duration-200 whitespace-nowrap"
          >
            <img
              src={addButton}
              alt="Add"
              className="w-[14px] h-[14px] align-middle pointer-events-none"
            />
            <span className="text-[#FCFBFA] font-sofia font-[500] text-[12px] leading-[110%] align-middle">
              New note
            </span>
          </button>
        </div>

        {/* Search Bar */}
        <div className="flex items-center gap-[8px]">
          <div className="flex h-[32px] flex-1 items-center gap-[6px] rounded-[6px] border border-[#D3C8BB] bg-white px-2">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="16"
              height="16"
              fill="none"
              viewBox="0 0 24 24"
              className="text-[#0A1423] opacity-70"
            >
              <path
                stroke="currentColor"
                strokeWidth="1.5"
                d="M11 4a7 7 0 104.9 11.9l3.6 3.6 1.4-1.4-3.6-3.6A7 7 0 0011 4z"
              />
            </svg>
            <input
              type="text"
              placeholder="Search notes..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="flex-1 text-[14px] text-[#0A1423] placeholder-[#8C7C6B] outline-none bg-transparent"
            />
          </div>
        </div>
      </div>

      {/* ─── Notes List ─────────────────────────────── */}
      <div className="absolute top-[120px] left-0 right-0 bottom-[20px] overflow-y-auto px-4">
        {filteredMemos.length === 0 ? (
          <p className="text-center mt-[200px] text-[#8C7C6B] text-[14px] font-sofia">
            No notes match your search.
          </p>
        ) : (
          <div className="space-y-3 mt-[8px]">
            {filteredMemos.map((memo) => (
              <div
                key={memo.id}
                className="relative flex-1 w-full cursor-pointer min-h-[93px] p-[12px] rounded-[12px]
      border border-[#F9E4CC] bg-[#FCF2E4] hover:shadow-md transition-all flex flex-col gap-[6px]"
                onClick={() => navigate("/newmemo", { state: memo })}
              >
                {/* Title */}
                <p className="font-sofia text-[14px] font-[600] leading-[140%] text-[#A76023] truncate">
                  {memo.title || "Untitled Note"}
                </p>

                {/* Text Preview */}
                <p className="font-sofia text-[12px] font-[300] leading-[140%] text-[#6C635B] truncate">
                  {getTextPreview(memo.text)}
                </p>

                {/* Footer Row (User + Modified Date) */}
                <div className="flex justify-between items-center border-t border-[#F9E4CC] pt-[6px] mt-[6px]">
                  {/* Left Side — User Name */}
                  <span className="font-sofia text-[10px] text-[#6C635B] leading-[140%]">
                    {user?.name || "User"}
                  </span>

                  {/* Right Side — Modified + Icon + Date */}
                  <div className="flex items-center gap-[4px]">
                    {/* Calendar Icon */}
                    <img
                      src={modifiedButton}
                      alt="Modified"
                      className="w-[12px] h-[12px] opacity-100"
                    />

                    {/* Modified Label */}
                    <span className="font-sofia text-[10px] text-[#6C635B] leading-[140%]">
                      Modified · {memo.date ? memo.date.split(",")[0] : "Today"}
                    </span>
                  </div>
                </div>

                {/* Three Dots Button */}
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    toggleMenu(memo.id);
                  }}
                  className="absolute top-2 right-2 w-[20px] h-[20px] flex items-center justify-center"
                  aria-expanded={openMenuId === memo.id}
                  aria-haspopup="true"
                >
                  <img
                    src={threeDots}
                    alt="Menu"
                    className="w-[18px] h-[18px]"
                  />
                </button>

                {/* Dropdown Menu */}
                {openMenuId === memo.id && (
                  // wrapper stops propagation to avoid navigating
                  <div
                    onClick={(e) => e.stopPropagation()}
                    className="absolute top-8 right-2 w-[120px] h-[108px]
          p-[6px_4px] bg-[#FCFBFA] border border-[#E5DDD3]
          rounded-tl-[8px] rounded-tr-[2px] rounded-br-[8px] rounded-bl-[8px]
          shadow-[0px_2px_10px_-3.42px_#2B34331F] flex flex-col gap-[4px] z-20"
                  >
                    {/* increase height to 144 px when share note is uncommented of upper div */}
                    {/* <button
                      onClick={() => shareNote(memo)}
                      className="w-[112px] h-[28px] flex items-center gap-[6px] rounded-[4px] px-[8px] py-[6px] text-left text-[12px] text-[#0A1423] hover:bg-[#F3ECE4]"
                    >
                      Share Note
                    </button> */}

                    <button
                      onClick={() => duplicateNote(memo)}
                      className="w-[112px] h-[28px] flex items-center gap-[6px] rounded-[4px] px-[8px] py-[6px] text-left text-[12px] text-[#0A1423] hover:bg-[#F3ECE4]"
                    >
                      Duplicate Note
                    </button>

                    <button
                      onClick={() => exportNote(memo)}
                      className="w-[112px] h-[28px] flex items-center gap-[6px] rounded-[4px] px-[8px] py-[6px] text-left text-[12px] text-[#0A1423] hover:bg-[#F3ECE4]"
                    >
                      Export PDF
                    </button>

                    <button
                      onClick={() => handleDeleteMemo(memo.id)}
                      className="w-[112px] h-[28px] flex items-center gap-[6px] rounded-[4px] px-[8px] py-[6px] text-left text-[12px] text-[#B83B3B] hover:bg-[#F3ECE4]"
                    >
                      Delete Note
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default NonEmptyNotes;
