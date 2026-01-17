import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import one from "../../../svgs/angryface.svg";
import two from "../../../assets/two.png";
import three from "../../../assets/three.png";
import four from "../../../assets/four.png";
import five from "../../../assets/five.png";
import upload from "../../../svgs/addImage.svg";

interface Props {
  setSubmitted: (value: boolean) => void;
}

/**
 * Questions layout:
 *  - first question: emoji overall (special UI)
 *  - remaining questions: star-only (1..5)
 */
const questions = [
  {
    id: "overall",
    type: "emoji",
    question: "How would you rate your overall experience?",
  },
  {
    id: "design",
    type: "stars",
    question: "How satisfied are you with the design and interface?",
  },
  {
    id: "intuitive",
    type: "stars",
    question: "Was the platform easy to understand and use?",
  },
  {
    id: "rca",
    type: "stars",
    question: "Was the RCA generation accurate and helpful?",
  },
];

const FeedbackFormNotSubmitted: React.FC<Props> = ({ setSubmitted }) => {
  const [overall, setOverall] = useState<number | null>(null); // 0..4 for emoji
  // ratings: for star questions store 1..5 (or null)
  const [ratings, setRatings] = useState<Record<string, number | null>>(() =>
    questions.reduce(
      (acc, q) => {
        if (q.type === "stars") acc[q.id] = null;
        return acc;
      },
      {} as Record<string, number | null>
    )
  );

  const [suggestions, setSuggestions] = useState<string>("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitMessage, setSubmitMessage] = useState<string>("");
  const suggestionsRef = useRef<HTMLDivElement>(null);
  const [suggestionsError, setSuggestionsError] = useState<string>(""); // frontend validation

  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  // -------------------------
  // Helpers
  // -------------------------
  const setStarRating = (id: string, value: number) => {
    setRatings((prev) => ({ ...prev, [id]: value }));
  };

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (file) {
      if (file.type !== "application/pdf") {
        setSubmitMessage("Please upload only PDF files");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        setSubmitMessage("File size must be less than 10MB");
        return;
      }
      setUploadedFile(file);
    }
  };

  const fileToBase64 = (file: File): Promise<string> =>
    new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          const base64 = reader.result.split(",")[1];
          resolve(base64);
        } else {
          reject(new Error("Failed to convert file"));
        }
      };
      reader.onerror = () => reject(new Error("Error reading file"));
      reader.readAsDataURL(file);
    });

  const prettyStars = (count: number | null) => {
    // returns array of booleans for filled star rendering
    const arr: boolean[] = [];
    for (let i = 1; i <= 5; i++) arr.push(!!(count && count >= i));
    return arr;
  };

  // Map stored values to submission-ready numbers:
  // emoji (0..4) -> (index + 1) = 1..5
  // stars (1..5) -> value
  // Backend expects: 1 star = 1, 2 stars = 2, etc. (not multiplied by 2)
  const buildSubmissionPayload = async () => {
    const payload: Record<string, any> = {};

    // Convert emoji rating (0-4) to 1-5 for backend
    if (overall !== null) {
      payload.overall = overall + 1;
    }

    // Convert star ratings (1-5) directly to backend
    Object.entries(ratings).forEach(([k, v]) => {
      if (v !== null) {
        payload[k] = v;
      }
    });

    // Add suggestions if provided (not required anymore)
    if (suggestions.trim()) {
      payload.suggestions = suggestions.trim();
    } else {
      payload.suggestions = null;
    }

    // Add file if uploaded
    if (uploadedFile) {
      payload.runbook = await fileToBase64(uploadedFile);
    }

    return payload;
  };

  const handleSubmit = async () => {
    // Validation: check if all ratings are provided
    if (overall === null) {
      setSubmitMessage("Please complete the overall experience rating");
      return;
    }

    // Check if all star questions are answered
    const allStarsAnswered = Object.values(ratings).every((v) => v !== null);
    if (!allStarsAnswered) {
      setSubmitMessage("Please complete all rating questions");
      return;
    }

    // Clear any previous error messages
    setSubmitMessage("");
    setSuggestionsError("");

    setIsSubmitting(true);

    try {
      const payload = await buildSubmissionPayload();

      if (
        typeof chrome !== "undefined" &&
        chrome.runtime &&
        chrome.runtime.sendMessage
      ) {
        chrome.runtime.sendMessage(
          { type: "submitFeedback", feedbackData: payload },
          (resp) => {
            if (resp?.success) {
              chrome.storage.local.set({ Submitted: true });
              setSubmitted(true);
              setSubmitMessage("Feedback submitted successfully!");
            } else {
              // backend error -> show in footer only
              setSubmitMessage(resp?.error || "Error submitting feedback");
            }
            setIsSubmitting(false);
          }
        );
      } else {
        // console.log("Submitting feedback:", payload);
        setTimeout(() => {
          setSubmitted(true);
          setIsSubmitting(false);
        }, 800);
      }
    } catch (err: any) {
      setSubmitMessage(
        `Error: ${err.message || "Failed to prepare submission"}`
      );
      setIsSubmitting(false);
    }
  };

  // -------------------------
  // Render
  // -------------------------
  return (
    <>
      {/* local custom scrollbar styling (keeps same look across pages) */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 7px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar { scrollbar-width: thin; scrollbar-color: #353B52 transparent; }
      `}</style>

      <div className="w-full h-full flex flex-col">
        {/* scrollable content */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-2 pt-1 pb-4 flex flex-col gap-4">
          {/* Title */}
          <div className="w-full mt-3 ml-2">
            <h1 className="text-[#0A1423] text-[22px] leading-[1.4] font-semibold font-sofiapro">
              Share Your Feedback
            </h1>
            <p className="text-[#8E8378] text-[14px] leading-[1.25] font-light font-sofiapro mt-[4px]">
              We&apos;d love to hear your thoughts about Dune AI.
            </p>
          </div>

          {/* SINGLE CARD: all questions inside one div (compact) */}
          <div className="w-full bg-[#FDFAF7] border border-[#F3ECE4] rounded-[12px] p-[12px] flex flex-col gap-[10px]">
            {questions.map((q, idx) => {
              const isEmoji = q.type === "emoji";
              const Divider =
                idx > 0 ? (
                  <div
                    key={`div-${q.id}`}
                    className="h-[1px] bg-[#F3ECE4] my-2"
                  />
                ) : null;

              const current = ratings[q.id] ?? null;

              return (
                <div key={q.id} className="w-full">
                  {Divider}

                  {/* QUESTION LABEL */}
                  <p className="text-[#0A1423] text-[14px] font-medium mb-2 font-sofiapro">
                    {q.question}
                  </p>

                  {/* EMOJI TYPE */}
                  {isEmoji ? (
                    <div
                      className="
                        w-full
                        bg-[#FAF6F1]
                        rounded-[40px]
                        flex
                        flex-nowrap
                        justify-between
                        items-center
                        p-[10px]
                        gap-[10px]
                      "
                    >
                      {[one, two, three, four, five].map((src, i) => {
                        const selected = overall === i;
                        return (
                          <div
                            key={i}
                            onClick={() => setOverall(i)}
                            className={`
                              h-[44px]
                              w-[44px]
                              rounded-[14px]
                              flex items-center justify-center
                              cursor-pointer
                              transition-all
                              ${
                                selected
                                  ? "bg-[#F3F4F6] border-2 border-[#2C405F]"
                                  : "bg-transparent border-0"
                              }
                            `}
                          >
                            <img src={src} className="h-[28px] w-[28px]" />
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    // STARS ONLY (no slider)
                    <div className="flex items-center mt-[2px]">
                      {/* Stars row - fill all remaining space */}
                      <div className="flex-1 flex items-center justify-between pr-2">
                        {prettyStars(current).map((filled, i) => {
                          const starIndex = i + 1;
                          return (
                            <button
                              key={i}
                              onClick={() => setStarRating(q.id, starIndex)}
                              title={`${starIndex} star`}
                              className="cursor-pointer flex-shrink-0 p-1"
                              aria-label={`${starIndex} star`}
                            >
                              {filled ? (
                                <svg
                                  className="w-4 h-4 text-[#F7C948]"
                                  viewBox="0 0 24 24"
                                  fill="currentColor"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path d="M12 .587l3.668 7.431L23.5 9.748l-5.75 5.602L19.333 24 12 19.897 4.667 24l1.583-8.65L.5 9.748l7.832-1.73L12 .587z" />
                                </svg>
                              ) : (
                                <svg
                                  className="w-4 h-4 text-[#B7AB9E]"
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  xmlns="http://www.w3.org/2000/svg"
                                >
                                  <path
                                    d="M12 17.27L18.18 21l-1.64-7.03L22 9.24l-7.19-.62L12 2 9.19 8.62 2 9.24l5.46 4.73L5.82 21z"
                                    strokeWidth="1.2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                </svg>
                              )}
                            </button>
                          );
                        })}
                      </div>

                      {/* Numeric label - fixed 50px */}
                      <div className="w-[100px] flex-shrink-0 text-[#8E8378] text-[13px] text-right font-sofiapro">
                        {current ? `${current} / 5` : "Not rated"}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {/* UPLOAD BLOCK */}
          <div className="w-full bg-[#FDFAF7] border border-[#F3ECE4] rounded-[12px] p-[14px] flex flex-col gap-[14px]">
            <p className="text-[#1D1B19] text-[14px] leading-[20px] font-medium font-sofiapro">
              Upload your log or runbook (optional)
            </p>

            <div
              className="w-full bg-[#FCFBFA] border border-[#E5DDD3] rounded-[8px] p-[20px_10px] flex flex-col items-center justify-center cursor-pointer text-center gap-[10px] border-dashed border-[1px]"
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadedFile ? (
                <div className="text-center">
                  <p className="text-[#2C405F] text-[12px] font-medium font-sofiapro">
                    ✓ {uploadedFile.name}
                  </p>
                  <p className="text-[#8E8378] text-[10px] font-sofiapro mt-1">
                    {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      setUploadedFile(null);
                    }}
                    className="text-red-400 text-[10px] mt-1 font-sofiapro"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <img
                    src={upload}
                    className="w-[24px] h-[24px] opacity-80"
                    alt="upload-icon"
                  />
                  <p className="text-[#8E8378] text-[12px] leading-[1.1] font-light font-sofiapro text-center">
                    Drag and drop or click to upload
                  </p>
                  <p className="text-[#8E8378] text-[10px] leading-[1.1] font-light font-sofiapro text-center">
                    PDF only (max 10MB)
                  </p>
                </>
              )}
              <input
                type="file"
                ref={fileInputRef}
                accept=".pdf"
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>

          {/* SUGGESTIONS */}
          <div
            ref={suggestionsRef}
            className="w-full bg-[#FDFAF7] border border-[#F3ECE4] rounded-[12px] p-[14px] flex flex-col gap-[14px]"
          >
            <p className="text-[#1D1B19] text-[14px] leading-[20px] font-medium font-sofiapro">
              Any suggestions or comments? (optional)
            </p>

            <div className="w-full bg-[#FCFBFA] border border-[#E5DDD3] rounded-[8px] p-[14px] flex">
              <textarea
                className="w-full h-[72px] bg-transparent resize-none text-[14px] font-light font-sofiapro leading-[1.25] text-[#1D1B19] placeholder:text-[#8E8378] placeholder:font-light outline-none"
                value={suggestions}
                onChange={(e) => {
                  setSuggestions(e.target.value);
                  if (suggestionsError) setSuggestionsError("");
                }}
                placeholder="Tell us what can be improved..."
                aria-label="Suggestions or comments"
              />
            </div>
          </div>
        </div>

        {/* Submit footer */}
        <div
          className="mb-1 w-full min-h-[64px] flex flex-col items-center justify-center px-[12px] py-[12px] bg-[#FDFAF7] border border-[#E5DDD3] rounded-[12px] shadow-lg"
          style={{ boxShadow: "0px 3px 10px -3.42px rgba(0, 0, 0, 0.1)" }}
        >
          <div className="flex flex-col items-center w-full">
            <button
              onClick={handleSubmit}
              disabled={isSubmitting}
              className="w-full h-[40px] bg-[#1A2D47] rounded-[8px] px-[16px] py-[10px] font-sofiapro font-medium text-[14px] leading-[1.2] text-[#FCFBFA] flex items-center justify-center disabled:opacity-60 disabled:cursor-not-allowed transition-all cursor-pointer"
            >
              {isSubmitting ? "Submitting..." : "Submit"}
            </button>

            {submitMessage && (
              <p
                className={`text-sm mt-2 font-sofiapro ${
                  submitMessage.includes("success")
                    ? "text-green-400"
                    : "text-red-400"
                }`}
              >
                {submitMessage}
              </p>
            )}
          </div>
        </div>
      </div>
    </>
  );
};

export default FeedbackFormNotSubmitted;
