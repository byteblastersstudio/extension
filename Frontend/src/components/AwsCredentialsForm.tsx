import React, { useState } from "react";
import { useNavigate } from "react-router-dom";

const AwsCredentialsForm: React.FC = () => {
  const [accessKey, setAccessKey] = useState("");
  const [secretKey, setSecretKey] = useState("");
  const [region, setRegion] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleConfirm = () => {
    if (!accessKey || !secretKey || !region) {
      setMessage("All fields are required.");
      return;
    }

    setLoading(true);

    chrome.storage.local.set(
      {
        awsAccessKey: accessKey,
        awsSecretKey: secretKey,
        awsRegion: region,
      },
      () => {
        setMessage("AWS Credentials saved successfully!");

        setTimeout(() => {
          setLoading(false);
          navigate("/authentication", { replace: true });
        }, 1000);
      }
    );
  };

  const handleClose = () => {
    navigate("/authentication", { replace: true });
  };

  return (
    <div className="relative ml-3.75 mr-3.75 mt-6 w-[full] flex flex-col card-shadow rounded-[18px] p-4 shadow-[0_4px_32px_#26273c79] border border-[rgba(255,255,255,0.12)] bg-white">
      {/* Close Button */}
      <button
        onClick={handleClose}
        className="absolute top-1 right-3 text-white hover:text-white"
      >
        ✕
      </button>

      <h2 className="text-[15px] font-bold mt-2 mb-6 text-center text-white">
        Enter AWS Credentials
      </h2>

      {/* Access Key */}
      <div className="mb-4">
        <label className="block text-white font-medium mb-1">
          ACCESS KEY ID
        </label>
        <input
          type="text"
          value={accessKey}
          onChange={(e) => setAccessKey(e.target.value)}
          className="w-full border border-white rounded-md p-2 text-white-900 focus:outline-none"
          placeholder="e.g., AKIA..."
        />
      </div>

      {/* Secret Key */}
      <div className="mb-4">
        <label className="block text-white font-medium mb-1">SECRET KEY</label>
        <input
          type="password"
          value={secretKey}
          onChange={(e) => setSecretKey(e.target.value)}
          className="w-full border border-white rounded-md p-2 text-white-900 focus:outline-none"
          placeholder="Enter your secret key"
        />
      </div>

      {/* Region */}
      <div className="mb-4">
        <label className="block text-white-700 font-medium mb-1">REGION</label>
        <input
          type="text"
          value={region}
          onChange={(e) => setRegion(e.target.value)}
          className="w-full border border-white-300 rounded-md p-2 text-white focus:outline-none"
          placeholder="e.g., us-east-1"
        />
      </div>

      {/* Message */}
      {message && <p className="text-center text-white mb-4">{message}</p>}

      {/* Confirm Button */}
      <button
        onClick={handleConfirm}
        className="mt-auto self-center inline-flex w-[147px] p-[1px] rounded-[5px] bg-gradient-to-r from-[#DD00FF] to-[#5031FF] hover:cursor-pointer disabled:opacity-50"
        disabled={loading}
      >
        {loading ? (
          <svg
            className="animate-spin h-5 w-5 text-white"
            xmlns="http://www.w3.org/2000/svg"
            fill="none"
            viewBox="0 0 24 24"
          >
            <circle
              className="opacity-25"
              cx="12"
              cy="12"
              r="10"
              stroke="currentColor"
              strokeWidth="4"
            ></circle>
            <path
              className="opacity-75"
              fill="currentColor"
              d="M4 12a8 8 0 018-8v8H4z"
            ></path>
          </svg>
        ) : (
          <span
            style={{ filter: "drop-shadow(0px 4px 24px rgba(0, 0, 0, 0.20))" }}
            className="w-full inline-flex items-center justify-center px-3 py-1 rounded-[5px] text-white text-[12px] font-medium bg-gradient-to-r from-[#871CAA] to-[#1C2FAA] bg-opacity-80 backdrop-blur-md"
          >
            CONFIRM
          </span>
        )}
      </button>
    </div>
  );
};

export default AwsCredentialsForm;
