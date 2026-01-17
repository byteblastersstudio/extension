import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { useNavigation } from "../../NavigationContext";

import backButton from "../../../svgs/backArrow.svg";
import PointUp from "../../../svgs/pointUpDropdown.svg";
import PointDown from "../../../svgs/arrowDownDropdown.svg";
import hillSvg from "../../../svgs/hillFooter.svg";

// --------------------------------------------------------------------------
// 1. FAQ DATA ARRAY (Question + Answer)
// --------------------------------------------------------------------------
type Props = {
  sidebarToggle: boolean;
};

const faqData = [
  {
    question: "What is DuneWorks AI and how does it help engineers?",
    answer:
      "DuneWorks AI is your Autonomous Engineering Twin. It continuously understands what you're working on by analyzing whatever appears on your screen — technical output, errors, behaviors, patterns, system responses, or unexpected changes. With Autonomous Mode, it observes in real time, detects important signals, and surfaces meaningful insights without you doing anything. It feels like having a high-level engineering partner beside you — fast, proactive, hands-free, and always available to guide your next step.",
  },
  {
    question: "Do I need to connect integrations like Jira or PagerDuty?",
    answer:
      "No. DuneWorks AI works immediately without integrations. It understands the content already visible on your screen and gives guidance instantly. Integrations are optional and only add deeper context or workflow automation, not a requirement.",
  },
  {
    question: "How secure is my data?",
    answer:
      "Your data never leaves your browser unless you upload something manually. All analysis is ephemeral, read-only, and compliant with GDPR & CCPA. DuneWorks AI cannot read passwords, private keys, or secure inputs.",
  },
  {
    question: "Can DuneWorks AI take autonomous actions on my behalf?",
    answer:
      "No. Even though Autonomous Mode analyzes your screen in real time, it never performs actions or changes anything in your tools. It only observes, interprets, and guides — all control stays with you.",
  },
  {
    question: "What can I ask the DuneWorks AI chat?",
    answer:
      "Anything an engineer might ask while trying to understand or debug something, such as:\n• “Explain what’s happening here.”\n• “Summarize this.”\n• “What should I check first?”\n• “Guide me through this issue.”\n• “Why is this happening?”\n• “Help me understand this output.”\n• “Analyze this page.” \n The chat is a purpose-built engineering intelligence assistant, designed to interpret context and simplify complex information.",
  },
  {
    question: "Why is DuneWorks not analyzing my page automatically?",
    answer:
      "Autonomous Mode may be off, or the page may not contain readable text. Enable Autonomous Mode or type: “Analyze this page.”",
  },
  {
    question: "Why does the extension say ‘No analyzable content found’?",
    answer:
      "Some dashboards render visuals as images or canvases instead of text. Upload a screenshot or scroll to reveal log text for better results.",
  },
  {
    question: "Can DuneWorks AI help with unfamiliar or unknown problems?",
    answer:
      "Yes — that’s one of its strongest capabilities. DuneWorks AI can interpret any unfamiliar or confusing information on your screen, explain what it means, highlight possible causes, and guide your next steps. Whether the issue is in a tool, a system, a process, or a workflow, your Engineering Twin gives you clarity within seconds.",
  },
  {
    question: "How can I contact the support team?",
    answer:
      "You can reach us anytime at support@duneworks.ai. You can also use the “Send Feedback” or “Contact Support” buttons inside the extension.",
  },
];

const FAQPage: React.FC<Props> = ({ sidebarToggle }) => {
  const [openFAQ, setOpenFAQ] = useState<number | null>(null);
  const navigate = useNavigate();
  const [history, setHistory] = useState<[]>([]);
  const { routeHistory } = useNavigation();

  useEffect(() => {
    chrome.storage.local.get(["history"], (res) => {
      setHistory(res.history);
    });
  }, []);

  const handleNavigation = () => {
    if (routeHistory.length > 1) {
      navigate(routeHistory[routeHistory.length - 2]);
    } else {
      navigate("/chat");
    }
  };

  return (
    <>
      <div className="w-full h-full flex flex-col bg-[#FAF6F1] ">
        {/* ------------------------------------------------------ */}
        {/* HEADER SECTION (Figma-accurate) */}
        {/* ------------------------------------------------------ */}
        <div className="w-full flex flex-col gap-[6px] p-4">
          {/* Top Row: Back Button + Title */}
          <div
            className="flex items-center gap-[10px] w-full"
            style={{ paddingRight: sidebarToggle ? "0" : "50px" }}
          >
            {/* Back Button */}
            <button
              onClick={() => handleNavigation()}
              className="
                w-[32px] h-[32px]
                flex items-center justify-center
                rounded-full
                bg-[#F3ECE4]
                border border-[#E5DDD3]
                p-2
                cursor-pointer
              "
            >
              <img src={backButton} alt="Back" className="w-[16px] h-[16px]" />
            </button>

            {/* Title */}
            <h1 className="text-[#0A1423] font-sofiapro text-[20px] font-semibold leading-[140%]">
              Frequently Asked Questions
            </h1>
          </div>

          {/* Subtitle */}
          <p className="text-[#8E8378] font-sofiapro text-[14px] font-light leading-[125%] mt-[2px]">
            Find quick answers to the most common questions about Dune AI.
          </p>

          {/* Divider Line */}
          <div className="w-full h-[1px] bg-[#F3ECE4] mt-[8px]" />
        </div>

        {/* ------------------------------------------------------------------ */}
        {/* FAQ QUESTIONS SECTION (scrollable) */}
        {/* ------------------------------------------------------------------ */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-4 pb-4 flex flex-col gap-2">
          {faqData.map((faq, index) => {
            const isOpen = openFAQ === index;

            return (
              <div
                key={index}
                className={`
                  w-full
                  rounded-[10px]
                  p-[12px]
                  flex flex-col
                  transition-all duration-200
                  ${
                    isOpen
                      ? "bg-[#FDFAF7] border border-[#B7AB9E] shadow-[0_0_20px_#00000005]"
                      : "bg-[#F3ECE4]"
                  }
                `}
              >
                {/* Top Row: Question + Arrow */}
                <div
                  className="flex justify-between items-start cursor-pointer"
                  onClick={() => setOpenFAQ(isOpen ? null : index)}
                >
                  {/* Question Text */}
                  <p className="text-[#1D1B19] font-sofiapro text-[14px] font-medium leading-[125%]">
                    {faq.question}
                  </p>

                  {/* Arrow Button */}
                  <img
                    src={isOpen ? PointUp : PointDown}
                    className="w-[18px] h-[18px] ml-2 shrink-0 cursor-pointer"
                    alt="toggle"
                  />
                </div>

                {/* Answer (only visible when open) */}
                {isOpen && (
                  <p className="text-[#6C635B] font-sofiapro text-[14px] font-light leading-[135%] mt-[8px] whitespace-pre-wrap">
                    {faq.answer}
                  </p>
                )}
              </div>
            );
          })}
        </div>

        {/* ------------------------------------------------------ */}
        {/* FOOTER FIX */}
        {/* ------------------------------------------------------ */}
        <div className="bg-[#F3ECE4] rounded-[10px] mx-[16px] flex flex-col items-center gap-[8px]">
          {/* Padded content (text + buttons) */}
          <div className="w-full flex flex-col items-center gap-[8px] pt-[20px] pb-[20px] px-[14px]">
            {/* Inner Text Box */}
            <div className="w-full max-w-[302px] flex flex-col items-center text-center gap-[6px]">
              <p className="text-[#0A1423] font-sofiapro text-[16px] font-semibold leading-[140%]">
                Still need help?
              </p>

              <p className="text-[#8E8378] font-sofiapro text-[14px] font-light leading-[125%]">
                Our support team is always ready to assist.
              </p>
            </div>

            {/* Buttons Block */}
            <div className="w-full max-w-[290px] flex flex-col items-center gap-[6px] mt-[6px]">
              {/* <div className="flex w-full mx-auto"> */}
              {/* Send Feedback */}
              <button
                onClick={() => navigate("/feedback-form")}
                className="w-[120px] h-[28px] min-h-[28px] max-h-[28px] flex items-center justify-center rounded-[6px] px-[12px] py-[6px] bg-[#E5DDD3] text-[#1D1B19] font-sofiapro font-medium text-[12px] leading-[110%] cursor-pointer"
              >
                Send Feedback
              </button>

              {/* Contact Support */}
              {/* <button
                  onClick={() => navigate("/contact")}
                  className="w-[120px] h-[28px] min-h-[28px] max-h-[28px] flex items-center justify-center gap-[6px] rounded-[6px] px-[12px] py-[6px] bg-[#E5DDD3] text-[#1D1B19] font-sofiapro font-medium text-[12px] leading-[110%] cursor-pointer"
                >
                  Contact Support
                </button> */}
            </div>

            {/* Uncomment if you want Take a Tour button later */}
            {/* <button className="w-[120px] h-[28px] ...">Take a Tour</button> */}
            {/* </div> */}
          </div>

          {/* SVG — OVERLAP */}
          <div className="w-full overflow-hidden rounded-b-[10px] -mt-[30px]">
            <img src={hillSvg} className="w-full h-auto block" />
          </div>
        </div>
        {/* just do -40 mt when tour is added nothing else */}
      </div>
    </>
  );
};

export default FAQPage;
