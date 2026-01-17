import React, { useState, useEffect, useCallback } from "react";
import PagerDutyNotification from "./PagerDutyNotification";
import feedback from "../svgs/feedback.svg";
import authIcon from "../svgs/auth.svg";
import Bell from "../svgs/notification.svg";
import settings from "../svgs/settings.svg";
import message from "../svgs/chat.svg";
import { User } from "lucide-react";
import { useNavigate, useLocation } from "react-router-dom";
import faq from "../svgs/faqSvg.svg";
import LogoSvg from "../svgs/Logo.svg";
import { Tooltip } from "./common/Tooltip";

interface SidebarItem {
  name: string;
  label: string;
  icon: string | React.FC<React.SVGProps<SVGSVGElement>>;
  route: string;
}

interface SidebarProps {
  profileImage: string;
  showProfileDropdown: boolean;
  onLogout?: () => void;
}

const sidebarItems: SidebarItem[] = [
  { name: "messages", label: "Chat", icon: message, route: "/chat" },
  // {
  //   name: "auth",
  //   label: "Connected Tools",
  //   icon: authIcon,
  //   route: "/authentication",
  // },
  {
    name: "Autonoumous Mode",
    label: "Autonomous Mode",
    icon: LogoSvg,
    route: "undefined",
  },
  // {
  //   name: "Notification",
  //   label: "Notification",
  //   icon: Bell,
  //   route: "/notification",
  // },
  // { name: "settings", label: "Settings", icon: settings, route: "/settings" },
  {
    name: "Feedback",
    label: "Feedback",
    icon: feedback,
    route: "/feedback-form",
  },
  {
    name: "Faq",
    label: "Faq",
    icon: faq,
    route: "/faq",
  },
];

const tooltipTextMap: Record<string, string> = {
  messages: "Chat",
  // auth: "Integrations",
  "Autonoumous Mode": "Autonomous Mode",
  Notification: "Notifications",
  // settings: "Settings",
  Feedback: "Feedback",
  Faq: "FAQ",
};

const Sidebar: React.FC<SidebarProps> = ({ profileImage, onLogout }) => {
  const [activeIcon, setActiveIcon] = useState<string>("");
  const navigate = useNavigate();
  const location = useLocation();
  const [showdropdown, setShowDropdown] = useState<boolean>(false);
  const [tour, setTour] = useState(false);
  const [step, setStep] = useState<number>(0);
  const [blur, setBlur] = useState(true);
  const [service, setService] = useState<string | null>();
  const [isAutonomousEnabled, setIsAutonomousEnabled] =
    useState<boolean>(false);
  const [ask, setAsk] = useState<boolean>(false);
  const [showask, setShowAsk] = useState<boolean>(true);
  const [dontAskAgain, setDontAskAgain] = useState<boolean>(false);

  const triggerPageActivationIndicator = useCallback(() => {
    if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
      return;
    }

    chrome.runtime.sendMessage(
      { type: "TRIGGER_PAGE_ACTIVATION_INDICATOR" },
      () => {
        const error = chrome.runtime.lastError;
        if (error) {
          console.debug(
            "Unable to trigger page activation indicator via background:",
            error.message
          );
        }
      }
    );
  }, []);

  useEffect(() => {
    const newRoute = location.pathname;
    if (newRoute == "/pricing") {
      setBlur(false);
    } else {
      setBlur(true);
    }
  }, [location]);
  const autonoumous = () => {
    if (isAutonomousEnabled == false) {
      return (
        <div
          className="flex flex-col w-[300px] justify-center text-center rounded-xl
           bg-[#FDFAF7] border border-[#E5DDD3] p-4"
        >
          <p className="text-[15px] text-black font-semibold">
            Are you sure you want to enable Autonomous Mode?
          </p>
          <p className="text-[12px] text-[#8E8378] font-medium px-4">
            You can always disable this mod in the sidebar or in the settings.
          </p>
          <div className="flex justify-between mt-5 mx-3">
            <button
              className="text-black bg-[#FDFAF7] px-9 py-2 font-semibold border border-[#E5DDD3] rounded-lg hover:cursor-pointer"
              onClick={() => {
                setAsk(false);
              }}
            >
              Cancel
            </button>
            <button
              className="text-white font-semibold
                px-9 py-2 bg-[#1A2D47] rounded-lg hover:cursor-pointer"
              onClick={() => {
                chrome.storage.local.set({ autonomousModeEnabled: true });
                setIsAutonomousEnabled(true);
                setAsk(false);
              }}
            >
              Turn On
            </button>
          </div>
        </div>
      );
    } else {
      return (
        <div
          className="flex flex-col w-[300px] justify-center text-center
          rounded-xl bg-[#FDFAF7] border border-[#E5DDD3] p-4"
        >
          <p className="text-[15px] text-black font-semibold">
            Turn off Autonomous Mode?
          </p>
          <p className="text-[12px] text-[#8E8378] font-medium px-4">
            Automation and auto-alerts will pause.
          </p>

          <div className="flex justify-between mt-5 mx-3">
            <button
              className="text-black bg-[#FDFAF7] px-9 py-2 font-semibold border border-[#E5DDD3] rounded-lg hover:cursor-pointer"
              onClick={() => {
                setAsk(false);
              }}
            >
              Cancel
            </button>
            <button
              className="text-white font-semibold px-9 py-2 bg-[#D1493E] rounded-lg hover:cursor-pointer"
              onClick={() => {
                chrome.storage.local.set({ autonomousModeEnabled: false });
                setIsAutonomousEnabled(false);
                setAsk(false);
              }}
            >
              Turn Off
            </button>
          </div>
        </div>
      );
    }
  };

  useEffect(() => {
    chrome.storage.local.get(
      ["Tour", "Step", "selectedNames", "autonomousModeEnabled"],
      (res) => {
        setTour(res.Tour);
        setStep(res.Step);
        if (res.selectedNames !== undefined) {
          setService(res.selectedNames.incident[0]);
        }
        if (res.autonomousModeEnabled !== undefined) {
          setIsAutonomousEnabled(Boolean(res.autonomousModeEnabled));
        }
      }
    );
    const onStorageChange = (
      changes: Record<string, chrome.storage.StorageChange>,
      area: string
    ) => {
      if (area == "local") {
        if (changes.Tour) {
          setTour(changes.Tour.newValue as boolean);
        }

        if (changes.Step) {
          setStep(changes.Step.newValue as number);
        }
        if (changes.autonomousModeEnabled) {
          setIsAutonomousEnabled(
            changes.autonomousModeEnabled.newValue === true
          );
        }
      }
    };

    chrome.storage.onChanged.addListener(onStorageChange);
    return () => {
      chrome.storage.onChanged.removeListener(onStorageChange);
    };
  }, []);

  useEffect(() => {
    const match = sidebarItems.find((item) =>
      location.pathname.startsWith(item.route)
    );
    setActiveIcon(match?.name || "");
  }, [location]);

  const handleClick = (name: string, route?: string) => {
    if (tour == true) {
      if (route == "/authentication" && step == 1) {
        setActiveIcon(name);
        if (route) navigate(route);
      } else if (route == "/active-incidents" && step == 2) {
        setActiveIcon(name);
        if (route) navigate(route);
      } else if (route == "/active-incidents/rootcauseanalysis" && step == 3) {
        setActiveIcon(name);
        if (route) navigate(route);
      }
    } else {
      setActiveIcon(name);
      if (route) navigate(route);
    }
  };

  const firstGroup = sidebarItems.slice(0, 2);
  const secondGroup = sidebarItems.slice(2);

  const renderItem = (item: SidebarItem): React.ReactNode => {
    const isActive = activeIcon === item.name;
    const tooltipText = tooltipTextMap[item.name];
    let autonomous;
    if (item.name === "Autonoumous Mode") {
      autonomous = true;
    }
    if (autonomous) {
      const button = (
        <button
          aria-label={
            isAutonomousEnabled
              ? "Disable Autonomous Mode"
              : "Enable Autonomous Mode"
          }
          onClick={() => {
            triggerPageActivationIndicator();
            chrome.storage.local.set({ autonomousModeEnabled: true });
            setIsAutonomousEnabled(true);
            // setAsk(true);
          }}
          className={`autonomous-button ${isAutonomousEnabled ? "glow-green" : "glow-red"}
                    flex flex-col items-center justify-center
                    w-full h-11  p-1.5 rounded-lg transition-colors hover:cursor-pointer
                    ${isActive ? "text-white" : "text-gray-600 hover:cursor-pointer hover:text-white"}
                    ${tour && blur ? "filter blur-[3px]" : ""}
                  `}
        >
          {typeof item.icon === "string" ? (
            <img
              src={item.icon}
              alt={item.label}
              className={`w-5 h-5 text-black autonomous-icon`}
            />
          ) : (
            React.createElement(item.icon, {
              className: "w-5 h-5 autonomous-icon",
            })
          )}
        </button>
      );
      return (
        <div key={item.name} className="relative group overflow-visible">
          {tooltipText ? (
            <Tooltip text={tooltipText} placement="left">
              {button}
            </Tooltip>
          ) : (
            button
          )}
        </div>
      );
    }
    const standardButton = (
      <button
        onClick={() => handleClick(item.name, item.route)}
        aria-label={item.label}
        className={`flex items-center justify-center w-full h-[44px] hover:cursor-pointer hover:text-white
            ${
              isActive && tour
                ? "text-white"
                : tour && blur
                  ? "filter blur-[3px]"
                  : "text-gray-600 hover:cursor-pointer hover:text-white "
            }`}
      >
        {item.name === "Notification" ? (
          <PagerDutyNotification />
        ) : typeof item.icon === "string" ? (
          <img
            src={item.icon}
            alt={item.label}
            className={`w-5 h-5 text-black`}
          />
        ) : (
          React.createElement(item.icon, { className: "w-5 h-5" })
        )}
      </button>
    );
    return (
      <div key={item.name} className="relative group overflow-visible">
        {tooltipText ? (
          <Tooltip text={tooltipText} placement="left">
            {standardButton}
          </Tooltip>
        ) : (
          standardButton
        )}
      </div>
    );
  };

  return (
    <>
      {ask && (
        <div
          className="fixed inset-0 flex items-center justify-center z-50"
          style={{ backgroundColor: "#00000033" }}
        >
          {autonoumous()}
        </div>
      )}
      <div className="flex flex-col bg-[#FDFAF7] h-full w-10 ">
        <div className="flex flex-col items-center gap-1 pt-2">
          <div className="relative flex flex-col items-center">
            {firstGroup.findIndex((i) => i.name === activeIcon) >= 0 && (
              <div
                className="absolute w-10 h-11 bg-[#E5DDD3] rounded-lg transition-transform"
                style={{
                  transform: `translateY(${firstGroup.findIndex((i) => i.name === activeIcon) * (40 + 11)}px)`,
                }}
              />
            )}
            <div className="flex flex-col items-center gap-2 relative z-10">
              {firstGroup.map(renderItem)}
            </div>
          </div>
        </div>
        <div className="flex-1" />
        <div className="flex flex-col items-center gap-1">
          <div className="relative flex flex-col items-center">
            {secondGroup.findIndex((i) => i.name === activeIcon) >= 0 && (
              <div
                className="absolute w-10 h-11 bg-[#E5DDD3] rounded-lg transition-transform"
                style={{
                  transform: `translateY(${secondGroup.findIndex((i) => i.name === activeIcon) * (40 + 11)}px)`,
                }}
              />
            )}
            <div className="flex flex-col items-center gap-2 relative z-10">
              {secondGroup.map(renderItem)}
            </div>
          </div>
        </div>
        <div className="flex flex-col items-center pt-4 mb-2 ">
          <button
            onClick={() => setShowDropdown((prev) => !prev)}
            className="w-full h-11 flex items-center justify-center text-gray-600 hover:cursor-pointer hover:text-white"
          >
            {profileImage ? (
              <img
                src={profileImage}
                alt="Profile"
                className={`w-6 h-6 rounded-full `}
              />
            ) : (
              <User className="w-6 h-6" />
            )}
          </button>
          {showdropdown && (
            <div className="absolute bottom-12 z-[9999] -translate-x-1/2 bg-[#F3ECE4] border border-gray-200 rounded-lg shadow-lg min-w-[120px] flex flex-col items-center">
              <button
                className="w-full px-4 py-2 text-md text-red-600 hover:bg-[#FAF6F1] text-left border-t border-gray-100 align-center"
                onClick={() => {
                  setShowDropdown(false);
                  if (onLogout) onLogout();
                }}
              >
                Logout
              </button>
            </div>
          )}
        </div>

        <style>
          {`
    .custom-scrollbar::-webkit-scrollbar-thumb { background: #353B52; border-radius: 8px; }
    .custom-scrollbar { scrollbar-width: none; scrollbar-color: #353B52 #23243A; }

    .autonomous-button {
    position: relative;
    overflow: visible; /* Changed to visible so glow can spread slightly */
    }

   .autonomous-icon {
    position: relative;
    z-index: 2;
    transition: all 0.3s ease;
  }

  .autonomous-button::before {
    content: '';
    position: absolute;
    top: 50%;
    left: 50%;
    transform: translate(-50%, -50%);
    border-radius: 50%;
    z-index: 0; /* Behind the icon */
    animation: borderBlink 1.6s ease-in-out infinite;
  }

  /* --- NEW COLOR LOGIC --- */

  /* Red Glow (OFF state) */
  .autonomous-button.glow-red::before {
    background: radial-gradient(circle, rgba(209, 73, 62, 0.6) 0%, rgba(209, 73, 62, 0) 70%);
    box-shadow: 0 0 10px rgba(209, 73, 62, 0.3);
  }

  /* Green Glow (ON state) */
  .autonomous-button.glow-green::before {
    background: radial-gradient(circle, rgba(34, 197, 94, 0.6) 0%, rgba(34, 197, 94, 0) 70%);
    box-shadow: 0 0 10px rgba(34, 197, 94, 0.3);
  }

  @keyframes borderBlink {
    0% {
      width: 6px;
      height: 6px;
      opacity: 0.3;
      background: radial-gradient(circle, rgba(26, 45, 71, 1) 0%, rgba(26, 45, 71, 0) 72%);
      box-shadow:
        0 0 14px rgba(26, 45, 71, 0.72),
        0 0 24px rgba(26, 45, 71, 0.45),
        0 0 10px rgba(255, 255, 255, 0.2);
    }
    30% {
      width: 28px;
      height: 28px;
      opacity: 1;
      background: radial-gradient(circle, rgba(52, 56, 63, 1) 0%, rgba(52, 56, 63, 0) 74%);
      box-shadow:
        0 0 20px rgba(52, 56, 63, 0.8),
        0 0 34px rgba(52, 56, 63, 0.5),
        0 0 18px rgba(255, 255, 255, 0.25);
    }
    60% {
      width: 32px;
      height: 32px;
      opacity: 1;
      background: radial-gradient(circle, rgba(238, 140, 117, 1) 0%, rgba(238, 140, 117, 0) 76%);
      box-shadow:
        0 0 18px rgba(238, 140, 117, 0.55),
        0 0 32px rgba(238, 140, 117, 0.45),
        0 0 14px rgba(255, 255, 255, 0.22);
    }
    100% {
      width: 8px;
      height: 8px;
      opacity: 0.18;
      background: radial-gradient(circle, rgba(243, 177, 110, 0.95) 0%, rgba(243, 177, 110, 0) 70%);
      box-shadow:
        0 0 14px rgba(243, 177, 110, 0.5),
        0 0 24px rgba(243, 177, 110, 0.28);
    }
  }

  .autonomous-button:hover .autonomous-icon {
    filter: drop-shadow(0 0 8px rgba(26, 45, 71, 0.6));
  }
`}
        </style>
      </div>
    </>
  );
};

export default Sidebar;
