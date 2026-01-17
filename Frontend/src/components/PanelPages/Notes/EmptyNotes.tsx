import React from "react";
import { useNavigate } from "react-router-dom";
import addButton from "../../../svgs/addButton.svg";
import addButton1 from "../../../svgs/Group.svg";

const EmptyNotes: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div className="flex relative w-full h-full opacity-100 border border-[#D3C8BB] bg-[#FAF6F1]">
      {/* Header Section */}
      <div className="absolute top-[22px] left-4 w-full flex flex-col gap-[12px]  opacity-100">
        {/* Title */}
        <div className="flex items-center">
          <p className="font-sofia font-[600] text-[24px] leading-[120%] text-[#0A1423]">
            Notes
          </p>
        </div>

        {/* Search Bar + Add Button */}

        {/* Search Bar starts here — matched exactly with NonEmptyNotes */}
        <div className="flex items-center gap-[8px] w-full pr-8">
          <div
            className="flex h-[32px] flex-1 items-center gap-[6px]
      rounded-[6px] border border-[#D3C8BB] bg-white px-2"
          >
            {/* Search Icon */}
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

            {/* Search Input */}
            <input
              type="text"
              placeholder="Search notes..."
              className="flex-1 text-[14px] text-[#0A1423] placeholder-[#8C7C6B]
                 outline-none bg-transparent font-sofia"
            />
          </div>
        </div>
        {/* Search Bar ends here */}
      </div>

      {/* You can later add your empty illustration and message below here */}

      {/* centre part start here */}
      <div
        className="absolute top-[227px] left-1/2 -translate-x-1/2
              w-[218px] h-[146px] flex flex-col items-center justify-center gap-[16px] opacity-100"
      >
        {/*icon,create a new note ,share and collaborate ,new note button*/}
        {/* icon */}
        <div
          className="w-[40px] h-[40px] bg-[#F3ECE4] rounded-[11.43px]
  flex items-center justify-center shrink-0 overflow-hidden"
          style={{
            lineHeight: 0,
          }}
        >
          <img
            src={addButton1}
            alt="Add"
            className="pointer-events-none block w-[28.57px] h-[28.57px] object-contain"
          />
        </div>

        {/* Title: Create a new note */}
        <div>
          <p className="font-sofia font-[500] text-[18px] leading-[120%] text-[#0A1423] text-center align-middle">
            Create a new note
          </p>
        </div>

        {/* Subtitle: Share and collaborate */}
        <div>
          <p className="font-sofia font-[300] text-[12px] leading-[125%] text-[#8E8378] text-center align-middle">
            Share and collaborate seamlessly
          </p>
        </div>

        {/* Button */}
        <div className="inline-flex w-[120px] p-[1px] rounded-[6px] bg-[#1A2D47] ">
          <button
            className="w-[101px] h-[32px] min-h-[32px] max-h-[32px]
  flex items-center justify-center gap-[6px]
  rounded-[6px] px-[14px] py-[6px]
  font-sofia font-[500] text-[13px] leading-[110%] text-[#FCFBFA] text-center
  bg-[#1A2D47] opacity-100
  hover:brightness-110 active:scale-[0.98]
  transition-all duration-200 whitespace-nowrap hover:cursor-pointer hover:bg-[#2c4263]"
            onClick={() => navigate("/newmemo")}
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
      </div>
    </div>
  );
};

export default EmptyNotes;
