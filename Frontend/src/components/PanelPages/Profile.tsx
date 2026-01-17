import React from "react";
import { useNavigate } from "react-router-dom";
import { useEffect, useState, useMemo } from "react";
import edit from "../../svgs/edit3.svg";
import logout from "../../svgs/logout.svg";
import arrow from "../../svgs/rightarrow.svg";
import connected from "../../svgs/connected.svg";
import export2 from "../../svgs/export.svg";
import trash2 from "../../svgs/trash2.svg";
import logoutbutton from "../../svgs/logoutbutton.svg";
import editprofile from "../../svgs/editprofile.svg";
import nointegration from "../../svgs/noservicesconnected.svg";
import { filter } from "framer-motion/m";
import useServiceAuthStatus from "../../Hooks/useServiceAuthStatus";
export interface ServiceItem {
  name: string;
  logo: string;
  isSelected: boolean;
  isConnected: boolean;
  homePage: string;
}

interface ProfileProps {
  profileImage: string | undefined;
  username: string | undefined;
  email: string | undefined;
  getDefaultIncidentManagementSystem: () => ServiceItem[];
  getDefaultMonitoringSystem: () => ServiceItem[];
  getDefaultCloudServiceProvider: () => ServiceItem[];
  onLogout: () => void;
}

const Profile: React.FC<ProfileProps> = ({
  profileImage,
  username,
  email,
  getDefaultIncidentManagementSystem,
  getDefaultMonitoringSystem,
  getDefaultCloudServiceProvider,
  onLogout,
}) => {
  const navigate = useNavigate();
  const { datadog, pagerDuty, aws, jira } = useServiceAuthStatus();
  const [suggestivePrompts, setSuggestivePrompts] = useState<boolean>(false);
  const [removeIntegrations, setRemoveIntegrations] = useState<boolean>(false);

  useEffect(() => {
    chrome.storage.local.get(["Prompts", "removeIntegrations"], (res) => {
      if (res.Prompts) {
        setSuggestivePrompts(res.Prompts);
      }
      if (res.removeIntegrations) {
        setRemoveIntegrations(res.removeIntegrations);
      }
    });
  }, []);

  const activeServiceNames = useMemo(() => {
    const services: string[] = [];
    if (jira) services.push("jira");
    if (pagerDuty) services.push("pagerduty");
    if (aws) services.push("aws");
    if (datadog) services.push("datadog");
    return services;
  }, [jira, pagerDuty, aws, datadog]);

  const connectedServiceObjects = useMemo(() => {
    const allAvailable = [
      ...getDefaultIncidentManagementSystem(),
      ...getDefaultMonitoringSystem(),
      ...getDefaultCloudServiceProvider(),
    ];

    return allAvailable.filter((svc) =>
      activeServiceNames.includes(svc.name.toLowerCase())
    );
  }, [
    activeServiceNames,
    getDefaultIncidentManagementSystem,
    getDefaultMonitoringSystem,
    getDefaultCloudServiceProvider,
  ]);

  const handleReconnect = () => {
    chrome.storage.local.set({ disconnected: [] });
  };

  const handleDisconnect = () => {
    const arr: string[] = [];
    for (let x = 0; x < activeServiceNames.length; x++) {
      arr.push(activeServiceNames[x]);
    }
    chrome.storage.local.set({ disconnected: arr });
  };

  const renderCard = (svc: ServiceItem, idx: number) => {
    const key = idx;
    const name = svc.name.toLowerCase();
    const logo = svc.logo;
    if (name == "pagerduty" && pagerDuty == false) return;
    if (name == "datadog" && datadog == false) return;
    if (name == "aws" && aws == false) return;
    if (name == "jira" && jira == false) return;
    else if (
      name != "pagerduty" &&
      name != "jira" &&
      name != "aws" &&
      name != "datadog"
    ) {
      return;
    }
    return (
      <div key={key} className="w-full mb-2">
        <div
          className={`bg-[#F3ECE4] rounded-[18px] p-1 shadow-md border border-[#E5DDD3]
            w-full hover:shadow-lg transition-all flex justify-between`}
        >
          <div className="flex ml-1 mt-2 mb-2 border-b">
            <img src={logo} />
            <h2
              className="text-xs font-semibold text-black break-words max-w-full"
              style={{
                height: "50px",
                overflow: "hidden",
                textOverflow: "ellipsis",
                display: "-webkit-box",
                WebkitLineClamp: 3,
                WebkitBoxOrient: "vertical",
              }}
            >
              {name}
            </h2>
          </div>

          <div className="flex justify-between mb-1">
            <div className="flex">
              <img src={connected} className="w-12 h-5" />
            </div>
          </div>
        </div>
      </div>
    );
  };

  return (
    <div className="flex flex-col ml-3 w-[full] mt-1 h-full bg-[#FAF6F1] rounded-[18px] p-1">
      <div className="mt-2 mb-2 border-b-[#FAF6F1] border-b-2 flex-shrink-0">
        <h1 className="text-black text-xl font-semibold text-left drop-shadow-sm tracking-wide ">
          Profile
        </h1>
      </div>

      <div className="flex flex-col justify-center rounded-lg p-2 border border-[#E5DDD3] flex-shrink-0">
        <div className="flex gap-2 mb-3">
          <img
            src={profileImage}
            className="w-8 h-8 rounded-full mt-1"
            alt="Profile"
          />
          <div className="flex flex-col">
            <span className="text-black text-[18px] font-semibold text-left drop-shadow-sm tracking-wide ">
              {username}
            </span>
            <span className="text-[14px] text-[#737373]">{email}</span>
          </div>
        </div>
        <div className="flex mx-auto gap-3">
          <img
            src={editprofile}
            className="h-7 hover:cursor-pointer"
            alt="Edit"
          />
          <img
            src={logoutbutton}
            className="h-7 hover:cursor-pointer"
            onClick={onLogout}
            alt="Logout"
          />
        </div>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar pt-5 pb-2">
        <div className="flex flex-col">
          <div className="flex">
            <p className="text-[14px] text-black font-semibold">
              AI Preferences
            </p>
          </div>
          <p className="text-[12px] text-[#8E8378] mb-2">
            Adjust how Dune AI responds and interacts with you
          </p>
          <div className="flex justify-between bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <div className="flex flex-col rounded-lg">
              <p className="text-[12px] text-black font-semibold">
                Suggestive Prompts
              </p>
              <p className="text-[12px] text-[#8E8378]">
                Show AI-powered suggestions
              </p>
            </div>
            <button
              onClick={() => {
                if (suggestivePrompts) {
                  chrome.storage.local.set({ Prompts: false });
                  setSuggestivePrompts(false);
                } else {
                  chrome.storage.local.set({ Prompts: true });
                  setSuggestivePrompts(true);
                }
              }}
              className={`flex p-1.5 rounded-lg transition-colors hover:cursor-pointer ${suggestivePrompts ? "text-white" : "text-gray-600 hover:text-white"}`}
            >
              <div
                className={`w-8 h-4 rounded-full flex items-center transition-colors duration-200 ${suggestivePrompts ? "bg-[#1A2D47]" : "bg-[#E5DDD3]"}`}
              >
                <div
                  className={`w-3 h-3 rounded-full bg-white shadow-md transform transition-transform duration-200 ${suggestivePrompts ? "translate-x-4" : "translate-x-1"}`}
                ></div>
              </div>
            </button>
          </div>
        </div>

        <div className="flex flex-col mt-4">
          <div className="flex justify-between">
            <p className="text-[14px] text-black font-semibold">
              Connected Integrations
            </p>
            <button className="flex gap-1.5 mt-1">
              <span
                className="text-black text-[10px] font-semibold hover:cursor-pointer"
                onClick={() => {
                  navigate("/authentication");
                }}
              >
                View Integrations
              </span>
              <img src={arrow} className="h-2 mt-1" alt="Arrow" />
            </button>
          </div>
          <p className="text-[12px] text-[#8E8378]">
            Overview of your connected services
          </p>
          <div className="flex mt-3">
            {connectedServiceObjects.length > 0 ? (
              <div className="grid grid-cols-2 gap-2">
                {connectedServiceObjects.map(renderCard)}
              </div>
            ) : (
              <div className="flex flex-col mx-auto text-center px-8 gap-3">
                <img
                  src={nointegration}
                  className="h-10"
                  alt="No Integrations"
                />
                <h2 className="text-[12px] text-[#8E8378]">
                  No integrations connected yet
                </h2>
              </div>
            )}
          </div>
        </div>

        <div className="flex flex-col mt-6">
          <div className="flex">
            <p className="text-[14px] text-black font-semibold">
              Disconnect Services
            </p>
          </div>
          <p className="text-[12px] text-[#8E8378] mb-2">
            Disconnect all your services in one go
          </p>
          <div className="flex justify-between items-center bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <div className="flex flex-col rounded-lg">
              <p className="text-[12px] text-black font-semibold">
                Remove all integrations
              </p>
            </div>
            <button
              onClick={() => {
                if (removeIntegrations) {
                  // Currently ON (Disconnected), so turn OFF (Reconnect)
                  chrome.storage.local.set({ removeIntegrations: false });
                  setRemoveIntegrations(false);
                  handleReconnect();
                } else {
                  // Currently OFF (Connected), so turn ON (Disconnect)
                  chrome.storage.local.set({ removeIntegrations: true });
                  setRemoveIntegrations(true);
                  handleDisconnect();
                }
              }}
              className={`flex p-1.5 rounded-lg transition-colors hover:cursor-pointer ${removeIntegrations ? "text-white" : "text-gray-600 hover:text-white"}`}
            >
              <div
                className={`w-8 h-4 rounded-full flex items-center transition-colors duration-200 ${removeIntegrations ? "bg-[#1A2D47]" : "bg-[#E5DDD3]"}`}
              >
                <div
                  className={`w-3 h-3 rounded-full bg-white shadow-md transform transition-transform duration-200 ${removeIntegrations ? "translate-x-4" : "translate-x-1"}`}
                ></div>
              </div>
            </button>
          </div>
        </div>

        <div className="flex flex-col mt-5">
          <div className="flex justify-between">
            <p className="text-[14px] text-black font-semibold">
              Data & Privacy
            </p>
          </div>
          <p className="text-[12px] text-[#8E8378]">
            Manage your account and data preferences
          </p>

          <div className="flex flex-col bg-[#F3ECE4] p-2 pb-3 rounded-lg mb-3 mt-3">
            <p className="text-[12px] text-black font-semibold">Export Data</p>
            <p className="text-[12px] text-[#8E8378]">
              Download a copy of your stored information.
            </p>
            <button className="w-full flex justify-center py-1.5 rounded-lg bg-[#E5DDD3] mt-2">
              <img src={export2} className="h-4 mr-3" alt="Export" />
              <span className="font-semibold text-[12px]">Export My Data</span>
            </button>
          </div>
          <div className="flex flex-col bg-[#F3ECE4] p-2 pb-3 rounded-lg">
            <p className="text-[12px] text-black font-semibold">
              Clear Chat History
            </p>
            <p className="text-[12px] text-[#8E8378]">
              Download a copy of your stored information.
            </p>
            <button className="w-full flex justify-center py-1.5 rounded-lg bg-[#E5DDD3] mt-2">
              <img src={trash2} className="h-4 mr-3" alt="Trash" />
              <span className="font-semibold text-[12px] text-[#D1493E]">
                Clear History
              </span>
            </button>
          </div>
        </div>

        <style>{`
          .custom-scrollbar::-webkit-scrollbar { width: 7px; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #E5DDD3; border-radius: 8px; }
          .custom-scrollbar { scrollbar-width: thin; scrollbar-color: #E5DDD3 #FAF6F1; }
        `}</style>
      </div>

      <div className="flex flex-col flex-shrink-0 pt-2 pb-1">
        <button className="w-full bg-[#E5DDD3] py-1 flex justify-center font-semibold rounded-lg">
          FAQ
        </button>
        <span className="flex mx-auto font-semibold text-[10px] mt-1">
          Version 1.1.0.0 Terms Privacy Policy
        </span>
      </div>
    </div>
  );
};

export default Profile;
