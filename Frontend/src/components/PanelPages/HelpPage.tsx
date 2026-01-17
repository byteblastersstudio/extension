import React, { useState } from "react";
import helping from "../../assets/helping.png";

const faqs = [
  {
    question: "How is Trail Blazer Ops different from other AI tools?",
    answer:
      "Trail Blazer Ops is built specifically for DevOps teams. While other tools are general-purpose, our chatbot understands incident workflows, DevOps terminology, and troubleshooting patterns. It’s like having an on-call SRE assistant inside your browser—ready with prevention tips, RCA help, and automated suggestions.",
  },
  {
    question: "Do I need to connect PagerDuty, Datadog, or other tools to use the chatbot?",
    answer: "No—while integrations unlock richer data, you can still ask general DevOps questions without them.",
  },
  {
    question: "What kind of DevOps help can the chatbot provide?",
    answer:
      "From root-cause analysis to alert debugging, runbook generation to best-practice guidance, it’s designed to speed up your response.",
  },
  {
    question: "What if I face a billing or payment issue?",
    answer:
      "For any billing questions our support team is on standby—just use the “Get in touch” button below.",
  },
  {
    question: "Can I trust Trail Blazer Ops with sensitive data during incident handling?",
    answer:
      "Absolutely. All processing happens client‑side in your browser, and we never store your incident details on our servers.",
  },
];

const HelpPage: React.FC = () => {
  const [openIndex, setOpenIndex] = useState<number | null>(0);

  const toggle = (i: number) => setOpenIndex(openIndex === i ? null : i);

  return (
    <div className="mx-auto w-[283px] mt-1 h-[78vh] card-shadow rounded-[18px] p-1 px-4 flex flex-col shadow-[0_4px_32px_#26273c79] border border-[#9EA1A4]"  style={{ backdropFilter: "blur(6px)" }}>
      <h1 className="text-white text-[15px] font-bold text-center mb-4">
        Frequently Asked Questions
      </h1>

      <div className="flex items-center text-white mt-4 mb-2 space-x-2">
        <svg
          xmlns="http://www.w3.org/2000/svg"
          className="w-6 h-6"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
        >
          {/* your diamond icon */}
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.5 5.5L12 2L15.5 5.5L12 9L8.5 5.5Z M15 12.5L18.5 9L22 12.5L18.5 16L15 12.5Z M8.5 18.5L12 15L15.5 18.5L12 22L8.5 18.5Z M2 12L5.5 8.5L9 12L5.5 15.5L2 12Z"
          />
        </svg>
        <span className="text-[14px] font-semibold">General Questions</span>
      </div>

      <div className="flex-1 min-h-0 mb-3 overflow-y-auto custom-scrollbar space-y-2">
        {faqs.map((faq, i) => (
  <div key={i} className="rounded-lg flex flex-col">
    <button
      onClick={() => toggle(i)}
      className="flex items-center justify-between w-full text-white text-start font-medium"
    >
      
      <span className="flex-1 pr-3">{faq.question}</span>

      <span className="flex-shrink-0 text-2xl mb-4 mr-1">
        {openIndex === i ? "−" : "+"}
      </span>
    </button>
    {openIndex === i && (
      <p className="mt-2 text-gray-300 text-[10px]">
        {faq.answer}
      </p>
    )}
  </div>
))}
      </div>
       
      {/* Bottom assistance banner */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 7px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }
        .custom-scrollbar { scrollbar-width: thin; scrollbar-color: #353B52 #23243A; }
        .prose-invert h1, .prose-invert h2, .prose-invert h3 { color: #E6E6E6; }
        .prose-invert p { margin: 0.5em 0; }
        .bot-message-action-group { position: relative; }
        .bot-actions-row { pointer-events: auto; }
        .bot-message-action-group .bot-actions-row {
          opacity: 0;
          transition: opacity 0.2s;
        }
        .bot-message-action-group:hover .bot-actions-row,
        .bot-message-action-group:focus-within .bot-actions-row {
          opacity: 1;
        }
      `}</style>
    </div>
  );
};

export default HelpPage;
