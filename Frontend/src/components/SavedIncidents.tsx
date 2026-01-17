import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  setScreen,
  setIncident,
  selectAllIncidents,
  selectResolvedIncidents,
  selectSavedIncidentIds,
  selectSavedTicketIds,
  toggleSavedIncident,
  loadSavedIncidents,
  loadSavedTickets,
  toggleSavedTicket,
  selectAllTickets,
  setTicket,
} from "../store/screenSlice";
import { Bookmark, BookmarkCheck, Info, Wifi, X } from "lucide-react";
import { useNavigate } from "react-router-dom";
import "../styles/view.css";
import { Ticket } from "lucide-react";
import flame from '../assets/flame.png'
import high from "../svgs/High.svg"
 

interface Incident {
  id: string;
  title: string;
 
  description: string;
  urgency: string;
  createdAt: string;
  incidentNumber: number;
  incident_id: string;
  incident_type: string;
  rootCause: string;
  impactOverview: string[];
  assignedTo: string;
  status?: string;
}

interface Ticket {
  assignee: { name?: string; email?: string };
  company:{ domain?:string; name?:string};
    created?: string;
    description?:string;
   id: string;
   issueType?:string;
  key: string;
  priority: string;
  project:{key:string;name?:string};
  reporter: { name?: string; email?: string };
  status:{category?:string;name?:string};
  summary: string;
  updated?: string;
  url?:string;
  isSaved?:boolean
}


const getBorderColor = (service:string , urgency:string): string => {
  if(service=="pagerduty"){
  switch (urgency.toLowerCase()) {
    case "critical":
      return "bg-gradient-to-r from-[#FF5977] to-[#9A1029]";
    case "high":
      return "bg-gradient-to-r from-[#ffa719] to-[#d76666]";
    case "medium":
      return "bg-gradient-to-r from-[#FFF159] to-[#FFA719]";
    case "low":
      return "bg-gradient-to-r from-[#3ED4DF] to-[#1D74F5]";
    default:
      return "bg-gray-500";
  }
}
else if(service=="jira"){
       switch (urgency.toLowerCase()) {
    case "highest":
      return "bg-gradient-to-r from-[#FF5977] to-[#9A1029]";
    case "high":
      return "bg-gradient-to-r from-[#ffa719] to-[#d76666]";
    case "medium":
      return "bg-gradient-to-r from-[#FFF159] to-[#FFA719]";
    case "lowest":
      return "bg-gradient-to-r from-[#3ED4DF] to-[#1D74F5]";
    default:
      return "bg-gray-500";
  }
}
 return "bg-gray-500";
};
const getTypeBadgeColor = (service:string , urgency:string): string => {
  if(service=="pagerduty"){
  switch (urgency.toLowerCase()) {
    case "critical":
      return "bg-[#4A2828]  text-white";
    case "high":
      return "bg-[#4D4A28]  text-white";
    case "medium":
      return "bg-[#5e4a0c] text-medium";
    case "low":
      return "bg-[#2A3170] text-white";
    default:
      return "bg-gray-500";
  }
}
else if(service=="jira"){
     switch (urgency.toLowerCase()) {
    case "highest":
      return "bg-[#4A2828]  text-white";
    case "high":
      return "bg-[#4D4A28]  text-white";
    case "medium":
      return "bg-[#5e4a0c] text-medium";
      case "low":
      return "bg-[#2A3170] text-white";
    case "lowest":
      return "bg-[#2A3170] text-white";
    default:
      return "bg-gray-500";
  }
}
return "bg-gray-500";

};
const getTypeBadgeIcon = (service:string , urgency:string) => {
  if(service=="pagerduty"){
  switch (urgency.toLowerCase()) {
    case "critical":
      return (
       <img src={flame} className="h-9"/>
      );
    case "high":
      return (
        <img src={high} className="w-4 h-4"/>
      );
    case "medium":
      return <Info size={9} className="mr-1 text-[#FFCD29]" />;
    case "low":
      return <Wifi size={9} className="mr-1 text-[#1D74F5]" />;
    default:
      return null;
  }
}
else if(service=="jira"){
switch (urgency.toLowerCase()) {
    case "highest":
      return (
        <img src={flame}/>
      );
    case "high":
      return (
        <img src={high} className="w-4 h-4"/>
      );
    case "medium":
      return <Info size={9} className="mr-1 text-[#FFCD29]" />;
    case "low":
      return <Wifi size={9} className="mr-1 text-[#1D74F5]" />;
    default:
      return null;
  }
}
return null;
};

function getTimePassedString(createdAt?: string) {
  if (!createdAt) return "unknown";
  const now = new Date();
  const then = new Date(createdAt);
  if (isNaN(then.getTime())) return "unknown";
  const diffMins = Math.floor((now.getTime() - then.getTime()) / 60000);
  const days = Math.floor(diffMins / 1440);
  const hours = Math.floor((diffMins % 1440) / 60);
  const mins = diffMins % 60;
  const parts: string[] = [];
  if (days) parts.push(`${days} day${days > 1 ? "s" : ""}`);
  if (!days && hours) parts.push(`${hours} hr${hours > 1 ? "s" : ""}`);
  if (!days && !hours && mins) parts.push(`${mins} min${mins > 1 ? "s" : ""}`);
  return parts.length ? parts.join(", ") : "0 minutes";
}

const IncidentCard: React.FC<{ incident: Incident; isSaved: boolean }> = ({ incident, isSaved }) => {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  return (
    <div className="w-full h-full mb-2">
      <div className="bg-white/5 rounded-[18px] p-1 shadow-md border flex flex-col justify-between hover:shadow-lg transition-all border-gray-700">
        <div className="flex justify-between items-center ml-1 mt-1">
         <div
              className={`inline-flex mt-1 mb-1 rounded-[5px] p-[1px] ${
                incident.status === "resolved" ? "bg-gradient-to-r from-[#2FF51D] to-[#9A8F10]" : getBorderColor("pagerduty" , incident.urgency)
              }`}
            >
          <span
                className={`inline-flex items-center gap-1 text-white px-1 rounded-[5px] text-[9px] font-medium ${
                  incident.status === "resolved" ? "bg-[#33642e]" : getTypeBadgeColor("pagerduty" , incident.urgency)
                }`}
              >
             {incident.status === "resolved" ? (
                  "Resolved"
                ) : (
                  <>
                    {getTypeBadgeIcon("pagerduty" , incident.urgency)}
                    <span className="ml-1">{(incident.urgency || "").toUpperCase()}</span>
                  </>
                )}
            </span>
          </div>
          <button onClick={() => dispatch(toggleSavedIncident(incident.incidentNumber.toString()))} className="text-white hover:opacity-80">
            {isSaved ? <BookmarkCheck size={16} className="fill-current" /> : <Bookmark size={16} />}
          </button>
        </div>
        <div className="flex-1 ml-1 mt-2 mb-2">
          <h2 className="text-xs font-semibold text-white break-words max-w-full">{incident.title}</h2>
          <span className="text-gray-400 text-[9px] block mt-1">Reported {getTimePassedString(incident.createdAt)} ago</span>
        </div>

        <div
          className="inline-flex justify-baseline mt-1 mb-1 rounded-[5px] p-[1px]
                    bg-gradient-to-r from-[#DD00FF] to-[#5031FF]"
        >
          <button
            className="inline-flex items-center w-full justify-center
                   bg-[linear-gradient(268deg,_rgba(28,47,170,1),_rgba(82,38,170,1),_rgba(135,28,170,1))]
                   text-white py-1 rounded-[4px] text-xs font-medium hover:cursor-pointer"
           onClick={() => {
                          dispatch(setIncident(incident));
                          dispatch(setScreen(1));
                          navigate("/active-incidents/rootcauseanalysis");
                        }}
          >
            {incident.status !== "resolved" ? "Get Immediate Help" : "View Details"}
          </button>
        </div>
      </div>
    </div>
  );
};


const TicketCard = React.memo(
  ({ ticket, isSaved, }: { ticket: Ticket; isSaved: boolean; isResolved?: boolean; }) => {
    const dispatch = useDispatch<any>();
    const navigate = useNavigate();

    const ticketId = String(ticket.id || ticket.key || "");
    const title = ticket.summary || ticket.key || (ticket as any).fields?.summary || "No title";
    const createdAt = ticket.created || (ticket as any).jiraCreatedAt || (ticket as any).fields?.created;

    return (
      <div className="w-full h-full mb-2">
        <div className="bg-white/2 rounded-[18px] p-1 shadow-md border border-[#A478FF]/40 h-full w-full hover:shadow-lg transition-all flex flex-col justify-between">
          <div className="flex justify-between items-center ml-1 mt-1">
           <div className={`inline-flex mt-1 mb-1 rounded-[5px] p-[1px] ${ String(ticket.status.name).toLowerCase()=="done" ? "bg-gradient-to-r from-[#2FF51D] to-[#9A8F10]" 
              :getBorderColor("jira" , ticket.priority)}`}>

             <span className={`inline-flex items-center gap-1 text-white px-1 rounded-[5px] text-[9px] font-medium ${
                String(ticket.status.name).toLowerCase()=="done" ? "bg-[#33642e]" : getTypeBadgeColor("jira" ,ticket.priority)}`}>
                {getTypeBadgeIcon("jira" , String(ticket.priority).toLowerCase())}
                <span className="ml-1">{(String(ticket.priority) || "").toUpperCase()}</span>
              </span>
            </div>

            
            <button onClick={() => dispatch(toggleSavedTicket(ticketId))} className="text-white flex-shrink-0 hover:cursor-pointer">
              {isSaved ? <BookmarkCheck size={16} className="fill-current" /> : <Bookmark size={16} />}
            </button>
          </div>

          <div className="flex-2 ml-1 mt-2 mb-2">
            <h2 className="text-xs font-semibold text-white break-words max-w-full">{title}</h2>
            <span className="text-gray-400 text-[9px] block mt-1">Reported {getTimePassedString(createdAt)} ago</span>
          </div>

          <div className="inline-flex justify-baseline mt-1 mb-1 rounded-[5px] p-[1px] bg-gradient-to-r from-[#DD00FF] to-[#5031FF]">
            <button
              className="inline-flex items-center w-full justify-center bg-[linear-gradient(268deg,_rgba(28,47,170,1),_rgba(82,38,170,1),_rgba(135,28,170,1))] text-white py-1 rounded-[4px] text-xs font-medium hover:cursor-pointer"
              onClick={() => {
                             
                             dispatch(setTicket(ticket));
                             dispatch(setScreen(1));
                             navigate("/active-incidents/rootcauseanalysis");
                           }}
            >
              {ticket.status?.category === "resolved" ? "View Ticket Resolution" : "View Details"}
            </button>
          </div>
        </div>
      </div>
    );
  },
  (prev, next) => {
    const prevId = String(prev.ticket.id || prev.ticket.key || "");
    const nextId = String(next.ticket.id || next.ticket.key || "");
    return prevId === nextId && prev.isSaved === next.isSaved && prev.ticket.summary === next.ticket.summary;
  }
);

export default function SavedIncidents() {
  const dispatch = useDispatch<any>();
  const navigate = useNavigate();
  const allIncidents = useSelector(selectAllIncidents) as Incident[];
  const resolvedIncidents = useSelector(selectResolvedIncidents) as Incident[];
  const savedIds = useSelector(selectSavedIncidentIds) as string[];

  const allTickets = useSelector(selectAllTickets) as Ticket[] | undefined;
const savedTicketIds = useSelector(selectSavedTicketIds) as string[];

  const [searchTerm, setSearchTerm] = useState("");
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [filterTimeline, setFilterTimeline] = useState<string>("all");
  const [assignmentFilter, setAssignmentFilter] = useState<"me" | "all">("all");
  const [service, setService] = useState<string | null>();

  const [draftPriority, setDraftPriority] = useState<string>(filterPriority);
  const [draftTimeline, setDraftTimeline] = useState<string>(filterTimeline);
  const [draftAssignment, setDraftAssignment] = useState<"me" | "all">(assignmentFilter);

  const [userName, setUserName] = useState<string | null>(null);
  const [showFilterModal, setShowFilterModal] = useState(false);

  
  const [savedTickets, setSavedTickets] = useState<Ticket[]>([]);

  const persistingRef = useRef(false);

  useEffect(() => {
    chrome.storage.local.get(["selectedNames"], (res) => {
      if (res.selectedNames !== undefined) {
        setService(String(res.selectedNames.incident?.[0] || "").toLowerCase() || null);
      }
    });

  }, []);

  
  useEffect(() => {
    chrome.storage.local.get(["savedIncidents", "filterPriority", "filterTimeline", "user", "assignmentFilter", "savedTickets"], (res) => {
      if (res.savedIncidents !== undefined) dispatch(loadSavedIncidents(res.savedIncidents || []));

      if (res.savedTickets !== undefined) {
        const raw = res.savedTickets || [];
 
        const normalized: Ticket[] = raw.map((r: any) => {
          if (typeof r === "string") {
            const found = (allTickets || []).find((t) => String(t.id || t.key) === String(r));
            if (found) return found;
       
            return {
              id: r,
              key: r,
              summary: r,
              priority: "low",
              status: {},
              labels: [],
              reporter: {},
              assignee: {},
              company: {},
    project: { key: "" },
            } as Ticket;
          } else {
            return r as Ticket;
          }
        });
        setSavedTickets(normalized);

       
        const ids = normalized.map((t) => String(t.id || t.key || "")).filter(Boolean);
        dispatch(loadSavedTickets(ids));
      }

      if (res.filterPriority) setFilterPriority(res.filterPriority);
      if (res.filterTimeline) setFilterTimeline(res.filterTimeline);
      if (res.assignmentFilter) setAssignmentFilter(res.assignmentFilter);
      setUserName(res.user?.name || null);
    });
    
  }, []); 


  useEffect(() => {
    if (!allTickets || allTickets.length === 0) return;
    setSavedTickets((prev) =>
      prev.map((t) => {
        const idKey = String(t.id || t.key || "");
        if (!idKey) return t;
        const found = allTickets.find((at) => String(at.id || at.key || "") === idKey);
        return found || t;
      })
    );
  }, [allTickets]);

  
  useEffect(() => {
    chrome.storage.local.set({ savedIncidents: savedIds, filterPriority, filterTimeline, assignmentFilter });
  }, [savedIds, filterPriority, filterTimeline, assignmentFilter]);

  
  useEffect(() => {
    if (persistingRef.current) {
   
      persistingRef.current = false;
      return;
    }
    chrome.storage.local.set({ savedTickets }, () => {
    
    });
    const ids = (savedTickets || []).map((t) => String(t.id || t.key || "")).filter(Boolean);
    dispatch(loadSavedTickets(ids));
  }, [savedTickets, dispatch]);
  const savedIncidents = useMemo(
    () => [...allIncidents, ...resolvedIncidents].filter((i) => savedIds.includes(i.incidentNumber.toString())),
    [allIncidents, resolvedIncidents, savedIds]
  );

  const filteredIncidents = useMemo(() => {
    return savedIncidents
      .filter((i) => {
        const created = new Date(i.createdAt),
          now = new Date();
        const diffMins = (now.getTime() - created.getTime()) / 60000;
        const priorityOk = filterPriority === "all" || i.urgency.toLowerCase() === filterPriority;
        let timeOk = true;
        if (filterTimeline === "lastHour") timeOk = diffMins <= 60;
        if (filterTimeline === "today") timeOk = created.toDateString() === now.toDateString();
        if (filterTimeline === "thisWeek") timeOk = diffMins <= 10080;
        const assignOk = assignmentFilter === "all" || (userName && i.assignedTo === userName);
        const searchOk =
          i.title.toLowerCase().includes(searchTerm.toLowerCase()) || i.description.toLowerCase().includes(searchTerm.toLowerCase());
        return priorityOk && timeOk && assignOk && searchOk;
      })
      .sort((a, b) => b.incidentNumber - a.incidentNumber);
  }, [savedIncidents, filterPriority, filterTimeline, assignmentFilter, userName, searchTerm]);

  const filteredTickets = useMemo(() => {
    const now = new Date();
    return savedTickets
      .filter((t) => {
        const created = new Date(t.created || (t as any).jiraCreatedAt || (t as any).fields?.created || Date.now());
        const diffMins = (now.getTime() - created.getTime()) / 60000;
        const priorityName = ((t.priority || (t as any).fields?.priority?.name || "") as string).toLowerCase();
        const priorityOk = filterPriority === "all" || priorityName === filterPriority;
        let timeOk = true;
        if (filterTimeline === "lastHour") timeOk = diffMins <= 60;
        if (filterTimeline === "today") timeOk = created.toDateString() === now.toDateString();
        if (filterTimeline === "thisWeek") timeOk = diffMins <= 10080;
        const assignOk =
          assignmentFilter === "all" || (userName && ((t as any).assignee?.name === userName || (t as any).reporter?.name === userName));
        const title = (t.summary || (t as any).fields?.summary || "").toString().toLowerCase();
        const desc = (t.description || (t as any).fields?.description || "").toString().toLowerCase();
        const searchOk = title.includes(searchTerm.toLowerCase()) || desc.includes(searchTerm.toLowerCase()) || (t.key || "").toLowerCase().includes(searchTerm.toLowerCase());
        return priorityOk && timeOk && assignOk && searchOk;
      })
      .sort((a, b) => {
        const ta = new Date(a.created || (a as any).jiraCreatedAt || 0).getTime();
        const tb = new Date(b.created || (b as any).jiraCreatedAt || 0).getTime();
        return tb - ta;
      });
  }, [savedTickets, filterPriority, filterTimeline, assignmentFilter, userName, searchTerm]);

  const handleApplyFilters = () => {
    setFilterPriority(draftPriority);
    setFilterTimeline(draftTimeline);
    setAssignmentFilter(draftAssignment);
    setShowFilterModal(false);
  };
  const handleClearFilters = () => {
    setDraftPriority("all");
    setDraftTimeline("all");
    setDraftAssignment("all");
    setFilterPriority("all");
    setFilterTimeline("all");
    setAssignmentFilter("all");
    setShowFilterModal(false);
  };

  
const savedSet = useMemo(
  () => new Set(savedTicketIds.map(id => String(id))),
  [savedTicketIds]
);

const savedFiltered = filteredTickets.filter(t =>
  savedSet.has(String(t.id ?? t.key ?? ''))
);
  
return (
    <div className="mx-auto w-[283px] mt-1 h-[78vh] card-shadow rounded-[18px] p-1 flex flex-col shadow-[0_4px_32px_#26273c79] border border-[#9EA1A4]" style={{ backdropFilter: "blur(6px)" }}>
      {showFilterModal && <div className="fixed inset-0 backdrop-blur-sm bg-black/30 z-10" onClick={() => setShowFilterModal(false)} />}
      <div className="mb-2">
        <h1 className=" text-white text-[15px] font-bold text-center drop-shadow-sm tracking-wide">Saved {service === "jira" ? "Tickets" : "Incidents"}</h1>
        <p className="text-white text-[9px] text-center font-light">Manage your bookmarked {service === "jira" ? "Jira tickets" : "incidents"} with filters and search</p>
      </div>

      <div className=" relative z-20 flex items-center mb-2 space-x-2 rounded-full border-2 border-[#533A69] px-3 py-0.2 shadow-inner">
        <input type="text" placeholder="Search" value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="relative flex-1 rounded-full px-2 text-sm placeholder-white text-white focus:outline-none" />
        <div className="relative">
          <button
            type="button"
            className="text-[#E6E6E6] hover:text-[#bebeff] transition-colors"
            onClick={() => {
              setDraftPriority(filterPriority);
              setDraftTimeline(filterTimeline);
              setDraftAssignment(assignmentFilter);
              setShowFilterModal(true);
            }}
          >
            <svg className="mt-1" width="16" height="16" viewBox="0 0 16 17" fill="none" xmlns="http://www.w3.org/2000/svg">
              <path d="M10.125 15.395C10.16 15.6575 10.0725 15.9375 9.87124 16.1212C9.79029 16.2024 9.69414 16.2667 9.58829 16.3106C9.48244 16.3545 9.36897 16.3771 9.25437 16.3771C9.13977 16.3771 9.0263 16.3545 8.92045 16.3106C8.81459 16.2667 8.71844 16.2024 8.63749 16.1212L5.12874 12.6125C5.03337 12.5192 4.96084 12.4051 4.91682 12.2791C4.87281 12.1531 4.85849 12.0187 4.87499 11.8862V7.40625L0.683743 2.0425C0.54165 1.86009 0.477535 1.62885 0.505407 1.39931C0.533279 1.16978 0.650873 0.960603 0.832493 0.8175C0.998743 0.695 1.18249 0.625 1.37499 0.625H13.625C13.8175 0.625 14.0012 0.695 14.1675 0.8175C14.3491 0.960603 14.4667 1.16978 14.4946 1.39931C14.5225 1.62885 14.4583 1.86009 14.3162 2.0425L10.125 7.40625V15.395ZM3.15999 2.375L6.62499 6.8025V11.6325L8.37499 13.3825V6.79375L11.84 2.375H3.15999Z" fill="currentColor" />
            </svg>
          </button>

          {showFilterModal && (
            <div className="absolute top-full right-0 mt-1 z-30">
              <div
                className="relative rounded-[5px] p-2 w-[180px] h-[280px] z-10 shadow-xl"
                style={{
                  borderRadius: "5px",
                  background: "rgba(194, 128, 239, 0.10)",
                  boxShadow: "4px 4px 5px 0px rgba(0, 0, 0, 0.25)",
                  backdropFilter: "blur(24.9px)",
                }}
              >
                <button className="absolute top-1 right-1 text-gray-300 hover:text-white" onClick={() => setShowFilterModal(false)}>
                  <X className="w-4 h-4" size={20} />
                </button>

                <h2 className="text-white text-[15px] font-bold mb-2 text-center">Filter {service === "jira" ? "Tickets" : "Incidents"}</h2>

                <div className="mb-2">
                  <label className="block text-white text-sm font-medium mb-2">Priority:</label>
                  <select className="w-full p-1 rounded-lg bg-[rgba(20,22,50,0.6)] text-white border border-[rgba(255,255,255,0.1)] focus:outline-none focus:ring-2 focus:ring-blue-500" value={draftPriority} onChange={(e) => setDraftPriority(e.target.value)}>
                    <option value="all">All Priorities</option>
                    <option value="critical">Critical</option>
                    <option value="high">High</option>
                    <option value="medium">Medium</option>
                    <option value="low">Low</option>
                  </select>
                </div>

                <div className="mb-2">
                  <label className="block text-white text-sm font-medium mb-2">Timeline:</label>
                  <select className="w-full p-1 rounded-lg bg-[rgba(20,22,50,0.6)] text-white border border-[rgba(255,255,255,0.1)] focus:outline-none focus:ring-2 focus:ring-blue-500" value={draftTimeline} onChange={(e) => setDraftTimeline(e.target.value)}>
                    <option value="all">All Time</option>
                    <option value="lastHour">Last Hour</option>
                    <option value="today">Today</option>
                    <option value="thisWeek">This Week</option>
                  </select>
                </div>

                <div className="mb-2">
                  <label className="block text-white text-sm font-medium mb-2">Assigned To:</label>
                  <select value={draftAssignment} onChange={(e) => setDraftAssignment(e.target.value as any)} className="w-full py-1 px-3 rounded-lg text-sm font-medium bg-[rgba(20,22,50,0.6)] text-gray-300 transition-colors hover:bg-[rgba(30,32,70,0.8)] focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {userName && <option value="me">Me</option>}
                    <option value="all">All</option>
                  </select>
                </div>

                <div className="flex space-x-2 mt-2">
                  <div className="flex justify-between mt-3 gap-[calc(var(--spacing)*9)]">
                    <button onClick={handleClearFilters} className="inline-flex justify-baseline mt-1 mb-1 rounded-[5px] p-[1px] bg-gradient-to-r from-[#DD00FF] to-[#5031FF]">
                      <span style={{ filter: "drop-shadow(0px 4px 24px rgba(0, 0, 0, 0.20))" }} className="inline-flex items-center w-full justify-center px-4 bg-[linear-gradient(268deg,_rgba(28,47,170,1),_rgba(82,38,170,1),_rgba(135,28,170,1))] text-white py-1 rounded-[4px] text-xs font-medium hover:cursor-pointer">
                        Clear
                      </span>
                    </button>

                    <button onClick={handleApplyFilters} className="inline-flex justify-baseline mt-1 mb-1 rounded-[5px] p-[1px] bg-gradient-to-r from-[#DD00FF] to-[#5031FF]">
                      <span style={{ filter: "drop-shadow(0px 4px 24px rgba(0, 0, 0, 0.20))" }} className="inline-flex items-center w-full justify-center px-4 bg-[linear-gradient(268deg,_rgba(28,47,170,1),_rgba(82,38,170,1),_rgba(135,28,170,1))] text-white py-1 rounded-[4px] text-xs font-medium hover:cursor-pointer">
                        Apply
                      </span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      <div className="flex-1 overflow-y-auto customscrollbar">
        <div className="grid grid-cols-2 gap-2 p-1" style={{ gridAutoRows: "1fr" }}>
          {service === "jira" ? (
            savedFiltered.length > 0 ? (
    savedFiltered.map((t) => (
      <div key={String(t.id || t.key)} className="col-span-1 min-w-0">
        <TicketCard
          ticket={t}
          isSaved={true}
          isResolved={
            t.status?.category === "resolved" ||
            (t as any).fields?.status?.name === "resolved"
          }
         
        />
      </div>
    ))
  ): (
              <div className="col-span-2 text-gray-400 text-center py-8">No saved tickets found</div>
            )
          ) : filteredIncidents.length > 0 ? (
            filteredIncidents.map((inc) => <IncidentCard key={inc.incidentNumber} incident={inc} isSaved={savedIds.includes(inc.incidentNumber.toString())} />)
          ) : (
            <div className="col-span-2 text-gray-400 text-center py-8">No saved incidents found</div>
          )}
        </div>
      </div>
    </div>
  );
}
