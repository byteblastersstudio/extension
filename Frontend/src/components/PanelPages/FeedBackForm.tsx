import React, { useEffect, useState } from "react";
import FeedbackFormNotSubmitted from "./Feedback/FeedbackFormNotSubmitted";
import FeedbackFormSubmitted from "./Feedback/FeedbackFormSubmitted";

const FeedbackForm: React.FC = () => {
  const [submitted, setSubmitted] = useState<boolean | null>(false);

  // useEffect(() => {
  //   chrome.storage.local.get("Submitted", (res) => {
  //     if (res.Submitted !== undefined) {
  //       setSubmitted(res.Submitted);
  //     } else {
  //       chrome.storage.local.set({ Submitted: false });
  //       setSubmitted(false);
  //     }
  //   });
  // }, []);

  if (submitted === null) {
    return (
      <div className="w-full h-full flex items-center justify-center bg-root">
        <div className="animate-spin rounded-full h-16 w-16 border-t-4 border-[#784ba0]"></div>
      </div>
    );
  }

  return (
    <div className="w-full h-full bg-root">
      {submitted ? (
        <FeedbackFormSubmitted />
      ) : (
        <FeedbackFormNotSubmitted setSubmitted={setSubmitted} />
      )}
    </div>
  );
};

export default FeedbackForm;
