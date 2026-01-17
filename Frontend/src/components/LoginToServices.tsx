import React, { useState, useEffect, useMemo } from "react";
import { Check, Search , ChevronLeft , ChevronRight } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import ErrorModal from "../ErrorModal";
import backbutton from "../svgs/backbutton.svg"
import search from "../svgs/search.svg"
import filter from "../svgs/filter.svg"
import authIcon from "../svgs/auth.svg"
import connectService from "../svgs/connectservice.svg"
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

type Category =
  | "incident"
  | "monitoring"
  | "cloud";

type SelectedNamesMap = Partial<Record<Category, string[]>>;

export interface LoginToServicesProps {
  getDefaultIncidentManagementSystem: () => ServiceItem[];
  getDefaultMonitoringSystem: () => ServiceItem[];
  getDefaultCloudServiceProvider: () => ServiceItem[];

 
  updateSelectedServices: (services: SelectedServices) => void;
  onSetupComplete?: (selectedOptions: SelectedServices) => void;
}

const LoginToServices: React.FC<LoginToServicesProps> = ({
  getDefaultIncidentManagementSystem,
  getDefaultMonitoringSystem,
  getDefaultCloudServiceProvider,
  updateSelectedServices,
  onSetupComplete,
}) => {
  const navigate = useNavigate();
  const categories: Category[] = [
    "incident",
    "monitoring",
    "cloud",
    
  ];

  const [activeCategory, setActiveCategory] = useState<Category>("incident");
  const [searchTerm, setSearchTerm] = useState<string>("");
 const[errorMessage , setErrorMessage] = useState<string | null>(null);
  // Dynamic headers and subtitles
  const headerMap: Record<Category, string> = {
    incident: "Connect your incident tools",
    monitoring: "Connect your monitoring tools",
    cloud: "Connect your cloud services",
   
  };

  const subtitleMap: Record<Category, string> = {
    incident: "Select the tools you use to supercharge your incident response",
    monitoring: "Select the monitoring tools you rely on to stay ahead of issues",
    cloud: "Select the cloud-service you rely on to seamlessly manage your cloud infra",
    
  };

  const [incidentServices, setIncidentServices] = useState<ServiceItem[]>([]);
  const [monitoringServices, setMonitoringServices] = useState<ServiceItem[]>([]);
  const [cloudServices, setCloudServices] = useState<ServiceItem[]>([]);
  
  const [selectedNames, setSelectedNames] = useState<SelectedNamesMap>({});

  // progress bar
  const currentStepIndex = categories.indexOf(activeCategory);
  const pct = (currentStepIndex / (categories.length - 1)) * 100;

  // load and rebuild services
  useEffect(() => {
    chrome.storage.local.get("selectedNames", (res: { selectedNames?: SelectedNamesMap }) => {
      const sel = res.selectedNames || {};
      setSelectedNames(sel);

      setIncidentServices(
        getDefaultIncidentManagementSystem().map((s) => ({
          ...s,
          isSelected: sel.incident?.includes(s.name) ?? false,
        }))
      );
      setMonitoringServices(
        getDefaultMonitoringSystem().map((s) => ({
          ...s,
          isSelected: sel.monitoring?.includes(s.name) ?? false,
        }))
      );
      setCloudServices(
        getDefaultCloudServiceProvider().map((s) => ({
          ...s,
          isSelected: sel.cloud?.includes(s.name) ?? false,
        }))
      );
    
    });
  }, []);

  // toggle and persist
  const toggleServiceConnection = (category: Category, idx: number) => {
    const toggleArray = (arr: ServiceItem[]) => {
      const currentlySelected = arr[idx]?.isSelected ?? false;
      return arr.map((item, i) => {
        if (i === idx) {
          return { ...item, isSelected: !currentlySelected };
        }
        return { ...item, isSelected: false };
      });
    };

    let updated: ServiceItem[] = [];
    switch (category) {
      case "incident":
        updated = toggleArray(incidentServices);
        setIncidentServices(updated);
        break;
      case "monitoring":
        updated = toggleArray(monitoringServices);
        setMonitoringServices(updated);
        break;
      case "cloud":
        updated = toggleArray(cloudServices);
        setCloudServices(updated);
        break;
    }
    const names = updated.filter((s) => s.isSelected).map((s) => s.name);
    const newMap = { ...selectedNames, [category]: names };
    setSelectedNames(newMap);
   
  };

  // render grid
  const renderServiceList = (services: ServiceItem[], category: Category) => (
    <div className="flex flex-col gap-1.5 rounded-lg">
        {services
          .filter(s =>
           s.name.toLowerCase().includes(searchTerm.toLowerCase()))
         .map((s, i) => {
        const isClickable =
      s.name === "PagerDuty" ||
      s.name === "DataDog" ||
      s.name === "AWS Cloud"||
      s.name === "Jira"
       return (
        <div className="flex border-[#E5DDD3] h-[52px] rounded-lg justify-between p-2">
            <div className="flex gap-1.5">
              <img src={s.logo}/>
              <span className="text-black text-[16px]">{s.name}</span>
            </div>
            <div className="flex justify-center">
              <img src={connectService} 
              className="h-7 mt-2 hover:cursor-pointer"/>
             </div>
        </div>
       )

  })}
      </div>

  );

  // gather options
  const options: SelectedServices = useMemo(() => ({
    incident: incidentServices.filter((s) => s.isSelected),
    monitoring: monitoringServices.filter((s) => s.isSelected),
    cloud: cloudServices.filter((s) => s.isSelected),
    
   
  }), [incidentServices, monitoringServices, cloudServices]);

  

  const handleNext = () => {

    if(currentStepIndex==categories.length-1)
    {
       let msg="";
       let arraymsg = []
       for(let i = 0;i<categories.length;i++)
       {
          if(options[categories[i]].length==0)
          {
              arraymsg.push(categories[i]);
          }
       }
       if(arraymsg.length!=0)
       {
         for(let i = 0;i<arraymsg.length;i++)
         { 
            if(arraymsg[i]=="sourceCodeIntegration") msg+="source code integration";
            else msg+=arraymsg[i];
            
            if(i!=arraymsg.length-1) msg+=","
         }
        setErrorMessage(`Please select atleast one service in ${msg} tools`)
        return;
       }
    }
    const idx = categories.indexOf(activeCategory);
    if (idx < categories.length - 1) {
      setSearchTerm("");
      setActiveCategory(categories[idx + 1]);
    } else {
       
   chrome.storage.local.set({
      selectedNames,
      selectedServices: options
    }, () => {
      updateSelectedServices(options);
      onSetupComplete?.(options);
         navigate('/loading');
    });
    }
  };
  
 const handleLeft = () => {
  const idx = categories.indexOf(activeCategory);

  if (idx > 0) {
    
    setSearchTerm("");
    setActiveCategory(categories[idx - 1]);
  } else {
    // first screen → back in browser history / to previous route
    navigate(-1);
  }
};
 const handleRight = () => 
 {
   const idx = categories.indexOf(activeCategory);

   if(idx<categories.length-1)
   {
     setSearchTerm("");
    setActiveCategory(categories[idx + 1]);
   }
   else{
    navigate(1);
   }
 };

  return (
    <div className="flex flex-col ml-3 w-[full] mt-1 h-full bg-[#FAF6F1] rounded-[18px] p-1">
       <div className="flex justify-start gap-2 mb-4">
        <img src={backbutton} className="mt-2 hover:cursor-pointer" onClick={()=>{
          navigate(-1)}}/>
        <h1 className={`text-black text-xl font-semibold text-left drop-shadow-sm tracking-wide mt-2`}>Add new integrations</h1>
       </div>
       
       {/* <div className={`flex justidy-start gap-1.5 mb-4 
            
        `}>
        <button className={`rounded-full px-2 py-1 hover:cursor-pointer ${activeCategory=="incident"? 'border':'border-0'}`} onClick={()=>{
           setActiveCategory("incident")
        }}> Incident</button>
        <button className={`rounded-full px-2 py-1 hover:cursor-pointer ${activeCategory=="monitoring"? 'border':'border-0'}`} onClick={()=>{
           setActiveCategory("monitoring")
        }}>Monitoring</button>
        <button className={`rounded-full px-2 py-1 hover:cursor-pointer ${activeCategory=="cloud"? 'border':'border-0'}`} onClick={()=>{
           setActiveCategory("cloud")
        }}>Cloud Services</button>
      </div> */}
      
      <div className="relative z-20 flex justify-between items-center gap-3">
        <div className="relative z-20 flex items-center mb-2 w-full rounded-lg bg-white border-2 border-[#EEE6DC] px-3 py-1">
          <img src={search} />
          <input
            type="text"
            placeholder="Search Incident"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="relative flex-1 rounded-full px-2 text-sm
          placeholder-gray-500 text-gray-500 focus:outline-none"
          />
        </div>
    
      </div>
           <div className="flex justify-between mb-2 text-[14px] border-b-[#F3ECE4]">
                 <div className="flex gap-1">
                   <button
                     className={`pt-3 pb-1 px-3 text-sm font-medium hover:cursor-pointer ${activeCategory === "incident" ? "text-[#1A2D47] border-b-3" : "text-[#8E8378]"}`}
                     onClick={() => setActiveCategory("incident")}
                   >
                     Incident
                   </button>
                   <button
                     className={`pt-3 pb-1 px-2 text-sm font-medium hover:cursor-pointer ${activeCategory === "monitoring" ? "text-[#1A2D47] border-b-3" : "text-[#8E8378] "}`}
                     onClick={() => setActiveCategory("monitoring")}
                   >
                     Monitoring
                   </button>
                     <button
                     className={`pt-3 pb-1 px-2 text-sm font-medium hover:cursor-pointer ${activeCategory === "cloud" ? "text-[#1A2D47] border-b-3" : "text-[#8E8378] "}`}
                     onClick={() => setActiveCategory("cloud")}
                   >
                     Cloud
                   </button>
                 </div>
                
               </div>
      {/* Services grid */}
     
      <div className="flex justify-center w-full overflow-y-auto customscrollbar">
            {activeCategory === "incident" && renderServiceList(incidentServices, "incident")}
            {activeCategory === "monitoring" && renderServiceList(monitoringServices, "monitoring")}
            {activeCategory === "cloud" && renderServiceList(cloudServices, "cloud")}
      </div>
     {errorMessage && <ErrorModal message={errorMessage} onClose={() => setErrorMessage(null)} />}
    </div>
  );
};

export default LoginToServices;
