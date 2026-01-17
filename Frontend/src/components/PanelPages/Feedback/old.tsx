import React, { useState, useRef } from "react";
import "../../../styles/view.css";
import "../../../styles/Progress.css";
import { useNavigate } from "react-router-dom";

import one from "../../../assets/one .png";
import two from "../../../assets/two.png";
import three from "../../../assets/three.png";
import four from "../../../assets/four.png";
import five from "../../../assets/five.png";
import upload from "../../../assets/upload.png";

const icons = [one, two, three, four, five];

interface Props {
  setSubmitted: (value: boolean) => void;
}

const FeedbackFormNotSubmitted: React.FC<Props> = ({ setSubmitted }) => {
  const [overall, setOverall] = useState<number | null>(null);
  const [design, setDesign] = useState<number | null>(null);
  const [intuitive, setIntuitive] = useState<number | null>(null);
  const [rca, setRca] = useState<number | null>(null);
  const [suggestions, setSuggestions] = useState<string>("");
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);
  const [submitMessage, setSubmitMessage] = useState<string>("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const navigate = useNavigate();

  const renderRow = (
    label: string,
    value: number | null,
    setter: React.Dispatch<React.SetStateAction<number | null>>
  ) => (
    <>
      <p className="text-white text-[12px] text-start mb-3">{label}</p>

      <div className="flex justify-center items-end gap-6 mb-4">
        {icons.map((src, idx) => {
          const isActive = value === idx;
          return (
            <div key={idx} className="h-8 flex items-center">
              <img
                src={src}
                alt={`rating-${idx + 1}`}
                onClick={() => setter(idx)}
                className={
                  `cursor-pointer transition-all duration-200 ` +
                  (isActive
                    ? "w-8 h-8 opacity-100"
                    : "w-6 h-6 filter grayscale opacity-80")
                }
              />
            </div>
          );
        })}
      </div>
    </>
  );

  const handleFileUpload = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0] || null;
    if (file) {
      if (file.type !== "application/pdf") {
        alert("Please upload only PDF files");
        return;
      }
      if (file.size > 10 * 1024 * 1024) {
        alert("File size must be less than 10MB");
        return;
      }
      setUploadedFile(file);
    }
  };

  const fileToBase64 = (file: File): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === "string") {
          resolve(reader.result.split(",")[1]);
        } else reject(new Error("Failed to convert file"));
      };
      reader.onerror = () => reject(new Error("Error reading file"));
      reader.readAsDataURL(file);
    });
  };

  const handleSubmit = async () => {
    if (
      overall === null ||
      design === null ||
      intuitive === null ||
      rca === null
    ) {
      setSubmitMessage("Please complete all rating questions");
      return;
    }

    setIsSubmitting(true);
    setSubmitMessage("");

    try {
      const feedbackData: any = {
        overall: overall + 1,
        design: design + 1,
        intuitive: intuitive + 1,
        rca: rca + 1,
        suggestions: suggestions || null,
      };

      if (uploadedFile) {
        feedbackData.runbook = await fileToBase64(uploadedFile);
      }

      const response = await new Promise<any>((resolve, reject) => {
        chrome.runtime.sendMessage(
          { type: "submitFeedback", feedbackData },
          (resp) => {
            if (chrome.runtime.lastError) reject(chrome.runtime.lastError);
            else resolve(resp);
          }
        );
      });

      if (response.success) {
        chrome.storage.local.set({ Submitted: true });
        setSubmitted(true);
      } else {
        setSubmitMessage(`Error: ${response.error}`);
      }
    } catch (error: any) {
      setSubmitMessage(`Error: ${error.message || error}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="relative w-full h-full card-shadow rounded-[18px] p-4 pt-2 flex flex-col shadow-[0_4px_32px_#26273c79] 
      border border-[#9EA1A4] overflow-y-auto customscrollbar"
      style={{ backdropFilter: "blur(6px)" }}
    >
      {/* Close Button */}
      <button
        className="absolute right-3 text-[18px] text-white hover:cursor-pointer"
        onClick={() => navigate(-1)}
      >
        ✕
      </button>

      {/* Heading */}
      <h1 className="text-[17px] text-white font-bold text-center mb-3 mt-1">
        Share your feedback
      </h1>

      {/* Scrollable Body */}
      <div className="flex flex-col overflow-y-auto pb-4">
        {renderRow(
          "How would you rate your overall experience?",
          overall,
          setOverall
        )}
        {renderRow(
          "How satisfied are you with the design and visual interface?",
          design,
          setDesign
        )}
        {renderRow(
          "Was the platform intuitive and easy to navigate?",
          intuitive,
          setIntuitive
        )}
        {renderRow("Was the RCA generation accurate and helpful?", rca, setRca)}

        {/* File Upload */}
        <p className="text-white text-[14px] mb-2">Upload your runbook here</p>

        <div
          className="border-2 border-[#8263C9] rounded p-5 pt-3 mb-4 flex flex-col items-center text-center cursor-pointer"
          onClick={() => fileInputRef.current?.click()}
        >
          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf"
            onChange={handleFileUpload}
            className="hidden"
          />

          {uploadedFile ? (
            <div className="text-green-400">
              <p>✓ {uploadedFile.name}</p>
              <p className="text-[10px]">
                {(uploadedFile.size / 1024 / 1024).toFixed(2)} MB
              </p>

              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setUploadedFile(null);
                }}
                className="text-red-400 text-[10px] mt-1"
              >
                Remove
              </button>
            </div>
          ) : (
            <>
              <img src={upload} className="w-10 h-9 mb-1" />
              <p className="text-[#AFAFB7] text-[14px]">
                Drag & drop your PDF here
              </p>
              <p className="text-[#AFAFB7] text-[10px]">
                or click to upload (max 10MB)
              </p>
            </>
          )}
        </div>

        {/* Suggestions */}
        <p className="text-white text-[14px] mb-2">
          Any additional suggestions?
        </p>

        <textarea
          className="w-full h-[120px] border-2 border-[#8263C9] rounded p-2 resize-none customscrollbar"
          value={suggestions}
          onChange={(e) => setSuggestions(e.target.value)}
          placeholder="Let us know what can be improved..."
        />
      </div>

      {/* Submit Button */}
      <div className="mt-auto flex flex-col items-center pt-2">
        <button
          className="inline-flex p-[1px] w-[200px] rounded-[20px] bg-gradient-to-r from-[#DD00FF] to-[#5031FF]"
          onClick={handleSubmit}
          disabled={isSubmitting}
        >
          <span className="w-full px-4 py-1 rounded-[18px] text-white text-[14px] font-medium bg-gradient-to-r from-[#391C55] to-[#221F55]">
            {isSubmitting ? "Submitting..." : "Submit Feedback"}
          </span>
        </button>

        {submitMessage && (
          <p className="text-red-400 text-[12px] mt-2">{submitMessage}</p>
        )}
      </div>
    </div>
  );
};

export default FeedbackFormNotSubmitted;
