
import React, { useEffect, useState, useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import "../styles/Progress.css";
import Duty from "../assets/Pagerduty.png"
import Dog from "../assets/Datadog.png"
import ErrorModal from "../ErrorModal";
import addSquare from "../svgs/addSquare.svg"
import filter from "../svgs/filter.svg"
import search from "../svgs/search.svg"
import addNew from "../svgs/addNew.svg"
import connected from "../svgs/connected.svg";
import disconnected from "../svgs/disconnected.svg";
import reconnect from "../svgs/reconnect.svg"
import notify from "../svgs/notify.svg"
import edit from "../svgs/edit.svg"
import nointegrations from "../svgs/noservicesconnected.svg"
import toolsettings from "../svgs/integrationsettings.svg"
import connectIntegration from "../svgs/ConnectIntegration.svg"
import useServiceAuthStatus from "../Hooks/useServiceAuthStatus"

import {
  Settings,
  Edit3,
  RefreshCw,
  Trash2,
  Bookmark
} from "lucide-react";
export interface ServiceItem {
  name: string;
  logo: string;
  isSelected: boolean;
  isConnected: boolean;
  homePage: string;
}

export interface SelectedServices {
  incident: ServiceItem[];
  monitoring: ServiceItem[];
  cloud: ServiceItem[];
  
}

interface GlobalAuthState {
  datadog: boolean;
  pagerDuty: boolean;
  aws: boolean;
  jira:boolean;
  // jira:boolean;
}

interface ServicesChoosedProps {
  selectedServices: SelectedServices;
  globalAuth: GlobalAuthState;
  onEditServices: () => void;
  getDefaultIncidentManagementSystem: () => ServiceItem[];
      getDefaultMonitoringSystem: () => ServiceItem[];
      getDefaultCloudServiceProvider: () => ServiceItem[];
  
}

const ServicesChoosed: React.FC<ServicesChoosedProps> = ({
  selectedServices,
  globalAuth,
  onEditServices,
  getDefaultIncidentManagementSystem,
  getDefaultMonitoringSystem,
  getDefaultCloudServiceProvider,
                      

}) => {
  

  const navigate = useNavigate();
  const [isLoading, setIsLoading] = useState(true);
  const [spinning, setSpinning] = useState<Record<string, boolean>>({});
  const [localSelectedServices, setLocalSelectedServices] = useState<SelectedServices>({
    incident: [],
    monitoring: [],
    cloud: [],
  });
    const { datadog, pagerDuty, aws, jira}= useServiceAuthStatus();
  const [searchTerm , setSearchTerm] = useState("");
  const [errorMessage , setErrorMessage] = useState<string | null>(null);
  const [googleIdToken , setGoogleIdToken]= useState<string|null>();
   useEffect(()=>{
     chrome.storage.local.get(["googleIdToken"] ,(res)=>{
         if(res.googleIdToken!==undefined)
         {
          setGoogleIdToken(res.googleIdToken);
         }
     })
      
  },[])
  useEffect(() => {
    
    chrome.storage.local.set({Step:1});
    if (
      selectedServices.incident.length ||
      selectedServices.monitoring.length ||
      selectedServices.cloud.length) 
      {
      setLocalSelectedServices(selectedServices);
      setIsLoading(false);
    } else {
      chrome.storage.local.get("selectedServices", (res) => {
        if (res.selectedServices) setLocalSelectedServices(res.selectedServices);
        setIsLoading(false);
      });
    }
  }, [selectedServices]);
  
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
            ...getDefaultCloudServiceProvider()
        ];

       
        return allAvailable.filter(svc => 
            activeServiceNames.includes(svc.name.toLowerCase())
        );
    }, [activeServiceNames, getDefaultIncidentManagementSystem, getDefaultMonitoringSystem, getDefaultCloudServiceProvider]);


 
   const renderCard = (svc: ServiceItem, idx: number) => {
    const key = idx;
    const name = svc.name.toLowerCase();
    const logo = svc.logo;

    // Keep your existing logic checks
    if (name == "pagerduty" && pagerDuty == false) return;
    if (name == "datadog" && datadog == false) return;
    if (name == "aws" && aws == false) return;
    if (name == "jira" && jira == false) return;
    else if (name != "pagerduty" && name != "jira" && name != "aws" && name != "datadog") {
      return;
    }

    return (
      <div key={key} className="w-full mb-2">
        <div
          className={`bg-[#F3ECE4] rounded-[12px] p-3 shadow-md border border-[#E5DDD3] 
            w-full hover:shadow-lg transition-all flex items-center justify-between`}
        >
          {/* Left Side: Logo and Name */}
          <div className="flex items-center gap-3">
            <img src={logo} alt={name} className="w-8 h-8 object-contain" />
            <h2 className="text-sm font-semibold text-black capitalize">
              {name === "aws" ? "AWS" : name.charAt(0).toUpperCase() + name.slice(1)}
            </h2>
          </div>

          {/* Right Side: Connected Icon */}
          <div className="flex items-center">
            <img src={connected} className="h-5 w-auto" alt="Connected" />
          </div>
        </div>
      </div>
    );
  };


  if (isLoading) return <div>Loading...</div>;
 
  return (
    <div className="flex flex-col ml-3 w-[full] mt-1 h-full bg-[#FAF6F1] rounded-[18px] p-1">
      <div className="flex flex-col mb-2">
        <h1 className={`text-black text-xl font-semibold text-left drop-shadow-sm tracking-wide mt-2`}>Integrations</h1>
      
      </div>
      
     <div className="flex justify-between mb-4 text-[14px] border-b-[#F3ECE4]">
             <div className="flex">
               <button
                 className={`pt-3 pb-1 px-3 text-sm font-medium hover:cursor-pointer 
                           text-[#1A2D47] border-b-2`}>
                 Connected
               </button>
             </div>
      </div>
 <div className="flex bg-white/2 overflow-y-auto customscrollbar">
    {connectedServiceObjects.length > 0 ? (
      <div className="flex flex-col w-full px-1"> 
        {connectedServiceObjects.map(renderCard)}
      </div>
    ) : (
      <div className="flex flex-col col-span-2 mx-auto text-center px-8 mt-[10vh] gap-3">
        <img src={nointegrations} className="h-10" />
        <h2 className="font-bold text-[15px]">No integrations connected yet</h2>
      </div>
    )}
  </div>
 {errorMessage && <ErrorModal message={errorMessage} onClose={() => setErrorMessage(null)} />}
    </div>
  ) 
};

export default ServicesChoosed;
