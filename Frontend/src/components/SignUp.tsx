import { useState, useEffect } from "react";
import { FcGoogle } from "react-icons/fc";
import { FaMicrosoft } from "react-icons/fa";
import { ImSpinner8 } from "react-icons/im";
import Logo from "../svgs/Logo.svg";
import title from "../svgs/title.svg";
import ErrorModal from "../../src/ErrorModal";
import microsoft from "../assets/microsoft.png";
import "../../src/styles/glow.css";
import layer from "../svgs/layer.svg";

import grid from "../svgs/grid.svg";
interface SignUpProps {
  onSignUpComplete?: (userInfo?: {
    name: string;
    email: string;
    token?: string;
    profileImage?: string;
  }) => void;
}
interface ApiResponse {
  response?: string;
  error?: string;
  answer?: string;
  data?: any;
  success: boolean;
}
const url =
  "https://docs.google.com/document/d/e/2PACX-1vTtM3cKoNkZhM3YPhUn53JJnJaX91SmCjl2PvIWilaadFZTTC8vPahaBOO1loZrAlzSn0UK3Ky7lmkN/pub";
const sendMessage = (message: object): Promise<ApiResponse> => {
  return new Promise((resolve, reject) => {
    if (!chrome || !chrome.runtime || !chrome.runtime.id) {
      return reject(
        new Error(
          "Chrome runtime is not available. This must be run in an extension context."
        )
      );
    }

    chrome.runtime.sendMessage(message, (response: ApiResponse) => {
      if (chrome.runtime.lastError) {
        return reject(chrome.runtime.lastError);
      }
      // The background script should send a `success` flag.
      if (response && response.success === false) {
        return reject(
          new Error(
            response.error ||
              "An unknown error occurred in the background script."
          )
        );
      }
      resolve(response);
    });
  });
};

export default function SignUp({ onSignUpComplete }: SignUpProps) {
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState<"GOOGLE" | "M365" | null>(null);

  const authMicrosoft = () =>
    new Promise<{
      success: boolean;
      token?: string;
      name?: string;
      email?: string;
      profileImage?: string;
      error?: string;
    }>((resolve) => {
      chrome.runtime.sendMessage(
        { type: "authenticate", provider: "m365" },
        (response) => {
          resolve(response as any);
        }
      );
    });
  const authRequest = () =>
    new Promise<{
      success: boolean;
      token?: string;
      name?: string;
      email?: string;
      profileImage?: string;
      error?: string;
    }>((resolve) => {
      chrome.runtime.sendMessage({ type: "googleAuth" }, (response) => {
        resolve(response as any);
      });
    });

  const handleOAuthSignUp = async (provider: "GOOGLE" | "M365") => {
    setError(null);
    setLoading(provider);
    const providerKey = provider === "GOOGLE" ? "google" : "m365";
    if (providerKey == "google") {
      let response = await authRequest();
      if (response.success == false || !response.token) {
        chrome.storage.local.get(["googleIdToken"], async (res) => {
          if (res.googleIdToken !== undefined) {
            response = await authRequest();
          }
          finalizeAuthResponse(response);
        });
      } else {
        finalizeAuthResponse(response);
      }
    } else {
      let response = await authMicrosoft();
      if (response.success == false) {
        setError("Authentication Failed .PLease try again");
        setLoading(null);
      } else if (response.success == true) {
        finalizeAuthResponse(response);
      }
    }
  };

  const finalizeAuthResponse = (result: {
    success: boolean;
    token?: string;
    name?: string;
    email?: string;
    profileImage?: string;
    error?: string;
  }) => {
    if (result.success) {
      doPostLogin(
        result.name!,
        result.email!,
        result.token,
        result.profileImage
      );
    } else {
      setError("Authentication Failed! Please try again");
    }
    setLoading(null);
  };

  const doPostLogin = (
    name: string,
    email: string,
    token?: string,
    profileImage?: string
  ) => {
    chrome.storage.local.set(
      { accessToken: token, name, email, profileImage },
      () => {
        onSignUpComplete?.({ name, email, token, profileImage });
      }
    );
  };

  useEffect(() => {
    chrome.storage.local.get(
      ["accessToken", "name", "email", "profileImage"],
      (data) => {
        if (data.accessToken) {
          onSignUpComplete?.({
            name: data.name,
            email: data.email,
            token: data.accessToken,
            profileImage: data.profileImage,
          });
        }
      }
    );
  }, [onSignUpComplete]);

  return (
    <div className="relative overflow-hidden flex flex-col items-center justify-center min-h-screen bg-[#FAF6F1]">
      <div className="absolute inset-x-0 bottom-0 w-full h-[45vh]">
        <img src={layer} className="bottom-0 w-full h-[45vh] z-10" />
      </div>

      <div className="mb-8 flex flex-col mx-auto items-center z-50">
        <img
          src={Logo}
          alt="DuneWorks AI Logo"
          className="h-15 mb-4 object-contain"
        />
        <img src={title} alt="Dune AI" className="w-full" />
      </div>

      <div className="flex flex-col items-center">
        <button
          onClick={() => handleOAuthSignUp("GOOGLE")}
          className={`w-full mb-2 flex items-center z-50 justify-center gap-3 py-3 px-8 bg-[#1A2D47] rounded-lg transition-all
       ${loading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
          disabled={loading !== null}
        >
          {loading === "GOOGLE" ? (
            <ImSpinner8 className="w-5 h-5 animate-spin text-white" />
          ) : (
            <>
              <FcGoogle className="w-5 h-5 text-[#EA4335]" />
              <span className="text-white font-normal font-sofia text-[14px]">
                Continue with Google
              </span>
            </>
          )}
        </button>

        <button
          onClick={() => handleOAuthSignUp("M365")}
          className={`w-full mt-2 flex items-center justify-center z-50 gap-3 py-3 px-8 bg-[#1A2D47] rounded-lg transition-all ${loading ? "opacity-50 cursor-not-allowed" : "cursor-pointer"}`}
          disabled={loading !== null}
        >
          {loading === "M365" ? (
            <ImSpinner8 className="w-5 h-5 animate-spin text-white" />
          ) : (
            <>
              <img src={microsoft} className="w-5 h-5 text-[#EA4335]" />
              <span className="text-white font-normal font-sofia text-[14px]">
                Continue with Microsoft
              </span>
            </>
          )}
        </button>
      </div>

      <div className="absolute flex flex-col text-[14px]  mx-auto text-center bottom-0 z-50 mb-4">
        <p
          className="pt-6 text-center text-gray-600 max-w-xs"
          onClick={() => {
            window.open(url, "_blank");
          }}
        >
          By continuing you agree to the
        </p>
        <p>
          <span className="text-black hover:pointer underline">
            Terms and Conditions
          </span>{" "}
          <span className="text-gray-600">and</span>{" "}
          <span className="text-black hover:pointer underline">
            Privacy and Policy
          </span>
        </p>
      </div>

      {error && <ErrorModal message={error} onClose={() => setError(null)} />}
    </div>
  );
}
