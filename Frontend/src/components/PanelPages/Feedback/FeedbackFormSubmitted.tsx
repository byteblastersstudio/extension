import React from "react";
import { useNavigate } from "react-router-dom";
import Check from "../../../svgs/greentick.svg";
import left from "../../../svgs/backbutton.svg";

const FeedbackFormSubmitted: React.FC = () => {
  const navigate = useNavigate();

  return (
    <div
      className="
    relative
    h-[calc(100%-16px)]
    w-[calc(100%-16px)]
    m-[8px]
    rounded-[12px]
    p-[14px]
    flex flex-col
    gap-[8px]
    shadow-[0_4px_32px_#26273c26]
    border border-[#F3ECE4]
    bg-[#FCFBFA]
  "
    >
      {/* Back button starts here */}
      <div className="flex justify-between">
        <img
          src={left}
          className="hover:cursor-pointer h-6 w-6"
          onClick={() => navigate("/chat")}
        />
      </div>

      {/* Center content wrapper starts here */}
      <div className="flex flex-col justify-center items-center w-full flex-1">
        {/* Content block (283x210) starts here */}
        <div
          className="
            flex flex-col justify-center items-center
            w-full h-[210px]
            gap-[10px]
          "
        >
          {/* Blue tick starts here */}
          <div
            className="
              h-[48px]
              w-[48px]
              rounded-full
              bg-[#E5F8EE]
              flex items-center justify-center
            "
          >
            <img src={Check} className="h-6 w-6 object-contain" />
          </div>
          {/* Blue tick ends here */}

          {/* Thank you text starts here */}
          <p
            className="
              text-[#0A1423]
              text-[24px]
              font-semibold
              leading-[120%]
              text-center
              w-[283px]
              font-sofiapro
            "
          >
            Thank you for your feedback!
          </p>
          {/* Thank you text ends here */}

          {/* Subtext starts here */}
          <p
            className="
              text-[#0A1423]
              text-[14px]
              font-light
              leading-[125%]
              text-center
              w-[283px]
              font-sofiapro
            "
          >
            If you need further assistance, reach out at{" "}
            <a href="mailto:support@duneworks.ai" className="underline">
              support@duneworks.ai
            </a>
          </p>
          {/* Subtext ends here */}
        </div>
        {/* Content block ends here */}

        {/* Button section starts here */}
        {/* <button
          onClick={() => navigate("/active-incidents")}
          className="

    w-[134px]
    h-[32px]
    flex items-center justify-center
    gap-[4px]
    rounded-[8px]
    border border-[#1A2D47]
    text-[#1A2D47]
    text-[12px]
    leading-[120%]
    font-sofiapro
    font-medium
    px-[14px] py-[8px]
    whitespace-nowrap
  "
        >
          Back to Dashboard
        </button> */}

        {/* Button section ends here */}
      </div>
      {/* Center content wrapper ends here */}
    </div>
  );
};

export default FeedbackFormSubmitted;
