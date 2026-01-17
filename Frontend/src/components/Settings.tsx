import { useNavigate } from "react-router-dom";
import { useEffect, useMemo, useState } from "react";
import useServiceAuthStatus from "../Hooks/useServiceAuthStatus";

export interface ServiceItem {
  name: string;
  logo: string;
  isSelected: boolean;
  isConnected: boolean;
  homePage: string;
}

interface SettingProps {
  getDefaultIncidentManagementSystem: () => ServiceItem[];
  getDefaultMonitoringSystem: () => ServiceItem[];
  getDefaultCloudServiceProvider: () => ServiceItem[];
}

const Settings: React.FC<SettingProps> = ({
  getDefaultIncidentManagementSystem,
  getDefaultMonitoringSystem,
  getDefaultCloudServiceProvider,
}) => {
  const navigate = useNavigate();
  const [pushNotifications, setPushNotifications] = useState<boolean>(false);
  const [fetchIssuesData, setFetchIssuesData] = useState<boolean>(false);
  const [fetchLogs, setFetchLogs] = useState<boolean>(false);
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

  useEffect(() => {
    chrome.storage.local.get(
      ["pushNotifications", "fetchIssuesData", "fetchLogs"],
      (res) => {
        // console.log("Settings fetched:", res);
        if (res.pushNotifications) {
          setPushNotifications(res.pushNotifications);
        }
        if (res.fetchIssuesData) {
          setFetchIssuesData(res.fetchIssuesData);
        }
        if (res.fetchLogs) {
          setFetchLogs(res.fetchLogs);
        }
      }
    );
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

  return (
    <div className="flex flex-col ml-3 w-[full] mt-1 h-full bg-[#FAF6F1] rounded-[18px] p-1">
      <div className="mt-2 mb-2 border-b-[#FAF6F1] border-b-2 flex-shrink-0">
        <h1 className="text-black text-xl font-semibold text-left drop-shadow-sm tracking-wide ">
          Prefrences
        </h1>
      </div>

      <div className="flex-1 overflow-y-auto custom-scrollbar pt-5 pb-2">
        {/* <div className="flex flex-col">
          <div className="flex">
            <p className="text-[14px] text-black font-semibold">
              Notification Preferences
            </p>
          </div>
          <p className="text-[12px] text-[#8E8378] mb-2">
            Manage how you receive updates from Dune AI
          </p>
          <div className="flex justify-between bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <div className="flex flex-col rounded-lg">
              <p className="text-[12px] text-black font-semibold">
                Push Notifications
              </p>
              <p className="text-[12px] text-[#8E8378]">
                Receive real-time alerts on your device
              </p>
            </div>
            <button
              title={
                pushNotifications
                  ? "Disable push notifications"
                  : "Enable push notifications"
              }
              onClick={() => {
                if (pushNotifications) {
                  chrome.storage.local.set({ pushNotifications: false });
                  setPushNotifications(false);
                } else {
                  chrome.storage.local.set({ pushNotifications: true });
                  setPushNotifications(true);
                }
              }}
              className={`flex p-1.5 rounded-lg transition-colors hover:cursor-pointer ${pushNotifications ? "text-white" : "text-gray-600 hover:text-white"}`}
            >
              <div
                className={`w-8 h-4 rounded-full flex items-center transition-colors duration-200 ${pushNotifications ? "bg-[#1A2D47]" : "bg-[#E5DDD3]"}`}
              >
                <div
                  className={`w-3 h-3 rounded-full bg-white shadow-md transform transition-transform duration-200 ${pushNotifications ? "translate-x-4" : "translate-x-1"}`}
                ></div>
              </div>
            </button>
          </div>
        </div> */}

        {/* <div className="flex flex-col">
          <div className="flex">
            <p className="text-[14px] text-black font-semibold">Data Sync</p>
          </div>
          <p className="text-[12px] text-[#8E8378] mb-2">
            Control how your data is automatically updated
          </p>
           <div className="flex justify-between bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <div className="flex flex-col rounded-lg">
              <p className="text-[12px] text-black font-semibold">
                Auto-Fetch Logs/Auto-Fetch Issues data
              </p>
              <p className="text-[12px] text-[#8E8378]">
                Automatically sync system logs
              </p>
            </div>
            <button
              onClick={() => {
                if (fetchLogs) {
                  chrome.storage.local.set({ fetchLogs: false });
                  setFetchLogs(false);
                } else {
                  chrome.storage.local.set({ fetchLogs: true });
                  setFetchLogs(true);
                }
              }}
              className={`flex p-1.5 rounded-lg transition-colors hover:cursor-pointer ${fetchLogs ? "text-white" : "text-gray-600 hover:text-white"}`}
            >
              <div
                className={`w-8 h-4 rounded-full flex items-center transition-colors duration-200 ${fetchLogs ? "bg-[#1A2D47]" : "bg-[#E5DDD3]"}`}
              >
                <div
                  className={`w-3 h-3 rounded-full bg-white shadow-md transform transition-transform duration-200 ${fetchLogs ? "translate-x-4" : "translate-x-1"}`}
                ></div>
              </div>
            </button>
          </div>

           <div className="flex justify-between bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <div className="flex flex-col rounded-lg">
              <p className="text-[12px] text-black font-semibold">
                Auto-Fetch Issues data
              </p>
              <p className="text-[12px] text-[#8E8378]">
                Automatically sync issue details
              </p>
            </div>
            <button
              onClick={() => {
                if (fetchLogs) {
                  chrome.storage.local.set({ fetchIssuesData: false });
                  setFetchIssuesData(false);
                } else {
                  chrome.storage.local.set({ fetchIssuesData: true });
                  setFetchIssuesData(true);
                }
              }}
              className={`flex p-1.5 rounded-lg transition-colors hover:cursor-pointer ${fetchIssuesData ? "text-white" : "text-gray-600 hover:text-white"}`}
            >
              <div
                className={`w-8 h-4 rounded-full flex items-center transition-colors duration-200 ${fetchIssuesData ? "bg-[#1A2D47]" : "bg-[#E5DDD3]"}`}
              >
                <div
                  className={`w-3 h-3 rounded-full bg-white shadow-md transform transition-transform duration-200 ${fetchIssuesData ? "translate-x-4" : "translate-x-1"}`}
                ></div>
              </div>
            </button>
          </div> *
        </div> */}

        <div className="flex flex-col">
          <div className="flex">
            <p className="text-[14px] text-black font-semibold">
              Connect/Disconnect Services
            </p>
          </div>
          <p className="text-[12px] text-[#8E8378] mb-2">
            Connect/Disconnect all your services in one go
          </p>
          <div className="flex justify-between items-center bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <div className="flex flex-col rounded-lg">
              <p className="text-[12px] text-black font-semibold">
                Disconnect all integrations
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
        <div className="flex flex-col">
          <div className="flex mb-3">
            <p className="text-[14px] text-black font-semibold">Coming Soon</p>
          </div>
          <div className="flex justify-between bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <p className="text-[12px] text-[#8E8378]">Theme Switch</p>
          </div>
          <div className="flex justify-between bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <p className="text-[12px] text-[#8E8378]">Font Size Adjustor</p>
          </div>
          {/* <div className="flex justify-between bg-[#F3ECE4] p-2 rounded-lg mb-3">
            <p className="text-[12px] text-[#8E8378]">
              Clear Cache / Session Data
            </p>
          </div> */}
        </div>

        <style>{`
          .custom-scrollbar::-webkit-scrollbar { width: 7px; }
          .custom-scrollbar::-webkit-scrollbar-thumb { background: #E5DDD3; border-radius: 8px; }
          .custom-scrollbar { scrollbar-width: thin; scrollbar-color: #E5DDD3 #FAF6F1; }
        `}</style>
      </div>

      <div className="flex flex-col flex-shrink-0 pt-2 pb-1">
        <button
          className="w-full bg-[#E5DDD3] py-1 flex justify-center font-semibold rounded-lg hover:cursor-pointer hover:bg-[#D3C4B2] transition-colors"
          onClick={() => navigate("/faq")}
        >
          FAQ
        </button>
        <span className="flex mx-auto font-semibold text-[10px] mt-1">
          Version 1.1.0.0 Terms Privacy Policy
        </span>
      </div>
    </div>
  );
};

export default Settings;
