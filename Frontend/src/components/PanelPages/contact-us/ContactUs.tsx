import React, { useRef, useState } from "react";
import { useNavigate } from "react-router-dom";

import backButton from "../../../svgs/backArrow.svg";
import upload from "../../../svgs/addImage.svg";

// Props from App.tsx
type Props = {
  sidebarToggle: boolean;
};

const ContactUs: React.FC<Props> = ({ sidebarToggle }) => {
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [message, setMessage] = useState("");

  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitMessage, setSubmitMessage] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);
  const messageRef = useRef<HTMLDivElement>(null);

  const [errors, setErrors] = useState({
    name: "",
    email: "",
    message: "",
  });

  const validate = () => {
    const newErrors = {
      name: name.trim() ? "" : "Required",
      email: email.trim() ? "" : "Required",
      message: message.trim() ? "" : "Required",
    };

    setErrors(newErrors);

    return !newErrors.name && !newErrors.email && !newErrors.message;
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0] || null;
    if (file) setUploadedFile(file);
  };

  const handleSubmit = () => {
    if (!validate()) {
      messageRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "center",
      });
      return;
    }

    setIsSubmitting(true);
    setSubmitMessage("");

    setTimeout(() => {
      setIsSubmitting(false);
      setSubmitMessage("Message sent successfully!");
    }, 800);
  };

  return (
    <>
      {/* Custom scrollbar */}
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 7px; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar { scrollbar-width: thin; scrollbar-color: #353B52 transparent; }
      `}</style>

      <div className="w-full h-full flex flex-col bg-[#FAF6F1]">
        {/* HEADER */}
        <div
          className="w-full flex flex-col gap-[6px] p-4 "
          style={{ paddingRight: sidebarToggle ? "0" : "50px" }}
        >
          <div className="flex items-center gap-[10px] ">
            <button
              onClick={() => navigate(-1)}
              className="w-[32px] h-[32px] flex items-center justify-center rounded-full bg-[#F3ECE4] border border-[#E5DDD3] p-2 cursor-pointer"
            >
              <img src={backButton} className="w-[16px] h-[16px]" />
            </button>

            <h1 className="text-[#0A1423] font-sofiapro text-[20px] font-semibold">
              Contact Us
            </h1>
          </div>

          <p className="text-[#8E8378] font-sofiapro text-[14px] font-light leading-[125%]">
            Please feel free to contact us and we will get back to you as soon
            as we can.
          </p>

          <div className="w-full h-[1px] bg-[#F3ECE4] mt-[8px]" />
        </div>

        {/* CONTENT */}
        <div className="flex-1 overflow-y-auto custom-scrollbar px-2 pt-1 pb-4 flex flex-col gap-4">
          {/* CARD */}
          <div className="w-full bg-[#FDFAF7] border border-[#F3ECE4] rounded-[12px] p-[14px] flex flex-col gap-4">
            {/* NAME */}
            <div>
              <p className="text-[#1D1B19] text-[14px] font-medium mb-2 font-sofiapro">
                Full Name
              </p>
              <input
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (errors.name) setErrors((p) => ({ ...p, name: "" }));
                }}
                className="w-full h-[40px] bg-[#FCFBFA] border border-[#E5DDD3] rounded-[8px] px-[12px] text-[14px] font-light font-sofiapro outline-none"
                placeholder="Enter your name"
              />
              {errors.name && (
                <p className="text-red-400 text-[12px] mt-1 font-sofiapro">
                  {errors.name}
                </p>
              )}
            </div>

            {/* EMAIL */}
            <div>
              <p className="text-[#1D1B19] text-[14px] font-medium mb-2 font-sofiapro">
                Email
              </p>
              <input
                type="email"
                value={email}
                onChange={(e) => {
                  setEmail(e.target.value);
                  if (errors.email) setErrors((p) => ({ ...p, email: "" }));
                }}
                className="w-full h-[40px] bg-[#FCFBFA] border border-[#E5DDD3] rounded-[8px] px-[12px] text-[14px] font-light font-sofiapro outline-none"
                placeholder="your@email.com"
              />
              {errors.email && (
                <p className="text-red-400 text-[12px] mt-1 font-sofiapro">
                  {errors.email}
                </p>
              )}
            </div>

            {/* MESSAGE */}
            <div ref={messageRef}>
              <p className="text-[#1D1B19] text-[14px] font-medium mb-2 font-sofiapro">
                Message
              </p>

              <div className="w-full bg-[#FCFBFA] border border-[#E5DDD3] rounded-[8px] p-[14px]">
                <textarea
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    if (errors.message)
                      setErrors((p) => ({ ...p, message: "" }));
                  }}
                  className="w-full h-[90px] bg-transparent resize-none text-[14px] font-light font-sofiapro outline-none"
                  placeholder="Write your message..."
                />
              </div>

              {errors.message && (
                <p className="text-red-400 text-[12px] mt-1 font-sofiapro">
                  {errors.message}
                </p>
              )}
            </div>
          </div>

          {/* UPLOAD BLOCK */}
          <div className="w-full bg-[#FDFAF7] border border-[#F3ECE4] rounded-[12px] p-[14px] flex flex-col gap-[14px]">
            <p className="text-[#1D1B19] text-[14px] font-medium font-sofiapro">
              Attach screenshot (optional)
            </p>

            <div
              className="w-full bg-[#FCFBFA] border border-[#E5DDD3] rounded-[8px] p-[20px_10px] flex flex-col items-center justify-center border-dashed cursor-pointer gap-[10px]"
              onClick={() => fileInputRef.current?.click()}
            >
              {uploadedFile ? (
                <p className="text-[#2C405F] text-[12px] font-medium font-sofiapro">
                  {uploadedFile.name}
                </p>
              ) : (
                <>
                  <img
                    src={upload}
                    className="w-[24px] h-[24px] opacity-80"
                    alt="upload"
                  />
                  <p className="text-[#8E8378] text-[12px] font-sofiapro">
                    Drag & drop or click to upload
                  </p>
                </>
              )}

              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileUpload}
                className="hidden"
              />
            </div>
          </div>
        </div>

        {/* FOOTER SUBMIT */}
        <div
          className="mb-1 w-full min-h-[64px] flex flex-col items-center justify-center px-[12px] py-[12px] bg-[#FDFAF7] border border-[#E5DDD3] rounded-[12px] shadow-lg"
          style={{ boxShadow: "0px 3px 10px -3.42px rgba(0,0,0,0.1)" }}
        >
          <button
            onClick={handleSubmit}
            disabled={isSubmitting}
            className="w-full h-[40px] bg-[#1A2D47] rounded-[8px] text-[#FCFBFA] font-medium font-sofiapro text-[14px] disabled:opacity-60 cursor-pointer"
          >
            {isSubmitting ? "Sending..." : "Send Message"}
          </button>

          {submitMessage && (
            <p className="text-green-600 text-sm mt-2 font-sofiapro">
              {submitMessage}
            </p>
          )}
        </div>
      </div>
    </>
  );
};

export default ContactUs;
