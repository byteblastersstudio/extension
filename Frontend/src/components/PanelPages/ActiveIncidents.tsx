import React, { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  setIncident,
  selectAllIncidents,
  toggleSavedIncident,
  selectSavedIncidentIds,
  selectResolvedIncidents,
  setResolvedIncidents,
  setTicket,
  setMyTickets,
  setAllTickets,
  toggleSavedTicket,
  selectAllTickets,
  selectSavedTicketIds,
  selectMyTickets,
} from "../../store/screenSlice";

import { Bookmark, BookmarkCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import high from "../../svgs/critical.svg";
import medium from "../../svgs/Medium.svg";
import low from "../../svgs/low.svg";
import filter from "../../svgs/filter.svg";
import time from "../../svgs/time.svg";
import search from "../../svgs/search.svg";
import options from "../../svgs/options.svg";
import checkbox from "../../svgs/Checkbox.svg";
import emptycheck from "../../svgs/emptycheck.svg";
import saved from "../../svgs/saved.svg";
import noincidents from "../../svgs/noincidents.svg";
import connectIntegration from "../../svgs/ConnectIntegration.svg";
import useServiceAuthStatus from "../../Hooks/useServiceAuthStatus";
import DetailDrawer, { Incident, Ticket } from "./DetailDrawer";

function getBadge(urgency?: string) {
  const s = urgency?.toLowerCase();
  if (s == "high" || s == "critical" || s == "highest")
    return <img src={high} />;
  if (s == "low" || s == "lowest") return <img src={low} />;
  if (s == "medium") return <img src={medium} />;
  return null;
}

function getTimePassedString(createdAt?: string) {
  if (!createdAt) return "";
  const d = new Date(createdAt);
  const now = new Date();
  const diffMs = now.getTime() - d.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 60) return `${diffMins} mins ago`;
  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours} hours ago`;
  return `${Math.floor(diffHours / 24)} days ago`;
}

const IncidentCard = React.memo(
  ({
    incident,
    isSaved,
    isResolved,
    onViewDetails,
  }: {
    incident: Incident;
    isSaved: boolean;
    isResolved: boolean;
    onViewDetails: (incident: Incident) => void;
  }) => {
    const dispatch = useDispatch();
    const incidentNumberStr = (incident.incidentNumber ?? incident.id) + "";

    return (
      <div className="w-full h-full mb-2">
        <div
          className={`bg-white/2 rounded-[18px] p-1 shadow-md border border-[#A478FF]/40 h-full w-full hover:shadow-lg transition-all flex flex-col justify-between`}
        >
          <div className="flex justify-between items-center ml-1 mt-1 gap-1.5">
            <button
              onClick={(e) => {
                e.stopPropagation();
                dispatch(toggleSavedIncident(incidentNumberStr));
              }}
              className="text-black flex-shrink-0 hover:cursor-pointer"
            >
              {isSaved ? (
                <BookmarkCheck size={16} className="fill-current" />
              ) : (
                <Bookmark size={16} />
              )}
            </button>
            <div className="inline-flex mt-1 mb-1 rounded-[5px] p-[1px]">
              {getBadge(incident.urgency)}
            </div>
          </div>

          <div className="flex-2 ml-1 mt-2 mb-2">
            <h2 className="text-xs font-semibold text-white break-words max-w-full">
              {incident.title}
            </h2>
            <span className="text-gray-400 text-[9px] block mt-1">
              {getTimePassedString(incident.createdAt)}
            </span>
          </div>

          <div className="inline-flex justify-baseline mt-1 mb-1 rounded-[5px] p-1 bg-[#1A2D47]">
            <button
              className="inline-flex items-center w-full justify-center text-white py-1 rounded-sm text-xs font-medium hover:cursor-pointer"
              onClick={() => onViewDetails(incident)}
            >
              {incident.status === "resolved"
                ? "View Resolution"
                : "View Details"}
            </button>
          </div>
        </div>
      </div>
    );
  }
);

const TicketCard = React.memo(
  ({
    ticket,
    isSaved,
    isResolved,
    onViewDetails,
  }: {
    ticket: Ticket;
    isSaved: boolean;
    isResolved: boolean;
    onViewDetails: (ticket: Ticket) => void;
  }) => {
    const dispatch = useDispatch();
    const [showOptions, setShowOptions] = useState<boolean>(false);
    const ticketId = String(ticket.id) || String(ticket.key) || "";

    return (
      <div className="w-full mb-2">
        <div
          className={`relative bg-[#F3ECE4] rounded-lg p-1 shadow-md border border-[#E5DDD3] w-full hover:shadow-lg transition-all flex flex-col justify-between`}
        >
          <div className="flex items-center justify-between">
            <div className="flex items-center ml-1 mt-1 gap-1.5">
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  dispatch(toggleSavedTicket(ticketId));
                }}
                className="text-black mb-1 flex-shrink-0 hover:cursor-pointer"
              >
                {isSaved ? (
                  <BookmarkCheck size={18} className="fill-current" />
                ) : (
                  <Bookmark size={18} />
                )}
              </button>
              <div className="inline-flex mb-1 rounded-[5px] p-[1px]">
                {getBadge(ticket.priority)}
              </div>
            </div>
          </div>

          <div className="flex-2 ml-1 mt-2 mb-2">
            <h2 className="text-xs font-semibold text-black break-words max-w-full line-clamp-3 h-[50px]">
              {String(ticket.summary)}
            </h2>
            <div className="flex text-black gap-1.5 mt-1">
              <img src={time} />
              <span>{getTimePassedString(ticket.created)}</span>
            </div>
          </div>

          <div className="inline-flex justify-baseline mt-1 mb-1 rounded-[5px] p-1 bg-[#1A2D47]">
            <button
              className="inline-flex items-center w-full justify-center text-white py-1 rounded-sm text-xs font-medium hover:cursor-pointer"
              onClick={() => onViewDetails(ticket)}
            >
              View Details
            </button>
          </div>
        </div>
      </div>
    );
  }
);

export default function ActiveIncidents() {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { jira, pagerDuty } = useServiceAuthStatus();

  const allIncidents = useSelector(selectAllIncidents) as Incident[];
  const resolvedIncidents = useSelector(selectResolvedIncidents) as Incident[];
  const savedIncidentIds = useSelector(selectSavedIncidentIds) as string[];

  const allTickets = useSelector(selectAllTickets) as Ticket[];
  const savedTicketIds = useSelector(selectSavedTicketIds) as string[];

  const [tour, setTour] = useState(false);
  const [filterPriority, setFilterPriority] = useState<string>("all");
  const [assignmentFilter, setAssignmentFilter] = useState<"me" | "all">("all");
  const [sourceFilter, setSourceFilter] = useState<
    "all" | "jira" | "pagerduty"
  >("all");

  const [userName, setUserName] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"active" | "resolved" | "all">(
    "active"
  );
  const [savedTab, setSavedTab] = useState<boolean>(false);
  const [searchTerm, setSearchTerm] = useState("");
  const [showFilterModal, setShowFilterModal] = useState(false);
  const myTickets = useSelector(selectMyTickets) as Ticket[];
  const [savedTickets, setSavedTickets] = useState([]);

  // --- Drawer State ---
  const [selectedItem, setSelectedItem] = useState<Incident | Ticket | null>(
    null
  );
  const [selectedType, setSelectedType] = useState<
    "incident" | "ticket" | null
  >(null);

  const handleViewDetails = (
    item: Incident | Ticket,
    type: "incident" | "ticket"
  ) => {
    // Sync redux for consistency if needed by other components
    if (type === "incident") dispatch(setIncident(item as Incident));
    else dispatch(setTicket(item as Ticket));

    setSelectedItem(item);
    setSelectedType(type);
  };

  useEffect(() => {
    chrome.storage.local.get(
      ["filterPriority", "user", "assignmentFilter", "Tour", "savedTickets"],
      (result) => {
        if (result.Tour) setTour(result.Tour);
        if (result.filterPriority) setFilterPriority(result.filterPriority);
        if (result.assignmentFilter)
          setAssignmentFilter(result.assignmentFilter);
        if (result.savedTickets !== undefined)
          setSavedTickets(result.savedTickets);
        setUserName(result.user?.name || null);
      }
    );
  }, []);

  useEffect(() => {
    if (jira && !pagerDuty && sourceFilter !== "jira") {
      setSourceFilter("jira");
    } else if (!jira && pagerDuty && sourceFilter !== "pagerduty") {
      setSourceFilter("pagerduty");
    }
  }, [jira, pagerDuty]);

  useEffect(() => {
    if (
      pagerDuty &&
      (activeTab === "resolved" || activeTab === "all") &&
      resolvedIncidents.length === 0
    ) {
      chrome.runtime.sendMessage(
        { action: "fetch_resolved_incidents" },
        (response) => {
          if (response && response.success) {
            dispatch(
              setResolvedIncidents(
                Array.isArray(response.data)
                  ? response.data
                  : response.data.incidents
              )
            );
          }
        }
      );
    }
  }, [activeTab, resolvedIncidents.length, dispatch, pagerDuty]);

  useEffect(() => {
    if (jira && assignmentFilter == "me") {
      chrome.runtime.sendMessage(
        { action: "fetch_my_jira_tickets" },
        (response) => {
          if (response && response.success) {
            dispatch(setMyTickets(response.data.issues));
          }
        }
      );
    }
  }, [assignmentFilter, jira]);

  const filteredTickets = useMemo(() => {
    const resolvedStatuses = new Set(["done", "closed", "resolved"]);
    if (sourceFilter === "pagerduty" || !jira) return [] as Ticket[];
    let ticketsToFilter =
      assignmentFilter == "me" ? myTickets || [] : allTickets || [];
    if (!Array.isArray(ticketsToFilter) || ticketsToFilter.length === 0)
      return [];

    return ticketsToFilter.filter((ticket) => {
      if (
        savedTab &&
        !savedTicketIds.includes(String(ticket.id) || String(ticket.key) || "")
      )
        return false;
      const status = String(ticket.status?.name || "")
        .toLowerCase()
        .trim();
      if (activeTab === "resolved" && !resolvedStatuses.has(status))
        return false;
      if (activeTab === "active" && resolvedStatuses.has(status)) return false;

      const urgency = (String(ticket.priority) || "low").toString();
      const priorityMatches =
        filterPriority === "all" ||
        urgency.toLowerCase() === filterPriority.toLowerCase();
      const searchMatches =
        searchTerm === "" ||
        (ticket.summary || "").toLowerCase().includes(searchTerm.toLowerCase());
      return priorityMatches && searchMatches;
    });
  }, [
    allTickets,
    myTickets,
    filterPriority,
    assignmentFilter,
    activeTab,
    savedTab,
    searchTerm,
    sourceFilter,
    jira,
    savedTicketIds,
  ]);

  const filteredIncidents = useMemo(() => {
    if (sourceFilter === "jira" || !pagerDuty) return [] as Incident[];
    let incidentsToFilter =
      activeTab === "active"
        ? allIncidents || []
        : activeTab === "resolved"
          ? resolvedIncidents || []
          : [...(allIncidents || []), ...(resolvedIncidents || [])];
    if (!incidentsToFilter || incidentsToFilter.length === 0)
      return [] as Incident[];

    return incidentsToFilter.filter((incident) => {
      if (
        savedTab &&
        !savedIncidentIds.includes(
          (incident.incidentNumber ?? incident.id).toString()
        )
      )
        return false;
      const urgency = (incident.urgency || "low").toString();
      const priorityMatches =
        filterPriority === "all" ||
        urgency.toLowerCase() === filterPriority.toLowerCase();
      const searchMatches =
        searchTerm === "" ||
        (incident.title || "").toLowerCase().includes(searchTerm.toLowerCase());
      return priorityMatches && searchMatches;
    });
  }, [
    allIncidents,
    resolvedIncidents,
    filterPriority,
    activeTab,
    savedTab,
    searchTerm,
    sourceFilter,
    pagerDuty,
    savedIncidentIds,
  ]);

  const renderList = () => {
    const combined = [
      ...filteredIncidents.map((i) => ({
        type: "incident",
        data: i,
        date: new Date(i.createdAt || 0),
      })),
      ...filteredTickets.map((t) => ({
        type: "ticket",
        data: t,
        date: new Date(t.created || 0),
      })),
    ];
    combined.sort((a, b) => b.date.getTime() - a.date.getTime());

    if (combined.length > 0) {
      return combined.map((item) => {
        if (item.type === "incident") {
          const incident = item.data as Incident;
          return (
            <div key={`inc-${incident.id}`} className="col-span-1 min-w-0">
              <IncidentCard
                incident={incident}
                isSaved={savedIncidentIds.includes(
                  (incident.incidentNumber ?? incident.id).toString()
                )}
                isResolved={activeTab === "resolved"}
                onViewDetails={(inc) => handleViewDetails(inc, "incident")}
              />
            </div>
          );
        } else {
          const ticket = item.data as Ticket;
          return (
            <div
              key={`tick-${String(ticket.id) || String(ticket.key)}`}
              className="col-span-1 min-w-0"
            >
              <TicketCard
                ticket={ticket}
                isSaved={savedTicketIds.includes(
                  String(ticket.id) || String(ticket.key) || ""
                )}
                isResolved={activeTab === "resolved"}
                onViewDetails={(tick) => handleViewDetails(tick, "ticket")}
              />
            </div>
          );
        }
      });
    }

    return !savedTab ? (
      <div className="flex flex-col col-span-2 mx-auto mt-[10vh] text-center px-8 gap-3">
        <img src={noincidents} className="h-10" />
        <h2 className="font-bold text-[15px]">No issues detected yet</h2>
        {/* <h2 className="text-[#8E8378] text-[13px]">Connect an integration to start receiving real-time updates.</h2>
             <img src={connectIntegration} className="h-7 hover:cursor-pointer" onClick={()=>{ navigate('/authentication'); }}/> */}
      </div>
    ) : (
      <div className="flex flex-col col-span-2 mx-auto text-center px-8 mt-4 gap-3">
        <img src={saved} className="h-10" />
        <h2 className="font-bold text-[15px]">No saved issues yet</h2>
      </div>
    );
  };

  return (
    <>
      <div className="flex flex-col ml-3 mr-1.5 w-[full] mt-1 h-full bg-[#FAF6F1] rounded-[18px] p-1">
        {/* Header */}
        <div className="mt-2 mb-2 border-b-[#FAF6F1] border-b-2">
          <h1 className="text-black text-xl font-semibold text-left drop-shadow-sm tracking-wide ">
            {sourceFilter === "pagerduty"
              ? `Incident Dashboard`
              : sourceFilter === "jira"
                ? `Tickets Dashboard`
                : `Unified Dashboard`}
          </h1>
        </div>

        {/* Search & Filter */}
        <div className="relative z-20 flex justify-between items-center gap-3">
          <div className="relative z-20 flex items-center mb-2 w-full rounded-lg bg-white border-2 border-[#EEE6DC] px-3 py-1">
            <img src={search} />
            <input
              type="text"
              placeholder="Search"
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              className="relative flex-1 rounded-full px-2 text-sm placeholder-gray-500 text-gray-500 focus:outline-none"
            />
          </div>
          <div className="flex items-center px-2.5 py-2 bg-white border-2 rounded-lg border-[#EEE6DC] mb-2 hover:cursor-pointer">
            <img
              src={filter}
              className="h-4 text-black"
              onClick={() => {
                setShowFilterModal(!showFilterModal);
              }}
            />
            {showFilterModal && (
              <div className="absolute right-1 top-10 mt-2 w-36 rounded-md shadow-lg bg-white ring-opacity-5 p-1 pb-1.5 z-30">
                <div className="px-2 py-1 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Priority
                </div>
                <button
                  onClick={() => setFilterPriority("all")}
                  className="flex gap-1.5 w-full text-left px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <img src={filterPriority === "all" ? checkbox : emptycheck} />
                  <span>All</span>
                </button>
                <button
                  onClick={() => setFilterPriority("critical")}
                  className="flex gap-1.5 w-full text-left px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <img
                    src={filterPriority === "critical" ? checkbox : emptycheck}
                  />
                  <span>Critical</span>
                </button>
                <button
                  onClick={() => setFilterPriority("high")}
                  className="flex gap-1.5 w-full text-left px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <img
                    src={filterPriority === "high" ? checkbox : emptycheck}
                  />
                  <span>High</span>
                </button>
                <button
                  onClick={() => setFilterPriority("low")}
                  className="flex gap-1.5 w-full text-left px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <img src={filterPriority === "low" ? checkbox : emptycheck} />
                  <span>Low</span>
                </button>

                <div className="border-t border-gray-100 my-1"></div>
                <div className="px-2 py-1 text-xs font-semibold text-gray-500 uppercase tracking-wider">
                  Source
                </div>
                <button
                  onClick={() => setSourceFilter("all")}
                  className="flex gap-1.5 w-full text-left px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <img src={sourceFilter === "all" ? checkbox : emptycheck} />
                  <span>All</span>
                </button>
                <button
                  onClick={() => setSourceFilter("pagerduty")}
                  disabled={!pagerDuty}
                  style={{ opacity: !pagerDuty ? 0.5 : 1 }}
                  className="flex gap-1.5 w-full text-left px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <img
                    src={sourceFilter === "pagerduty" ? checkbox : emptycheck}
                  />
                  <span>PagerDuty</span>
                </button>
                <button
                  onClick={() => setSourceFilter("jira")}
                  disabled={!jira}
                  style={{ opacity: !jira ? 0.5 : 1 }}
                  className="flex gap-1.5 w-full text-left px-2 py-2 text-sm text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  <img src={sourceFilter === "jira" ? checkbox : emptycheck} />
                  <span>Jira</span>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* Tabs */}
        <div className="flex justify-between mb-2 text-[14px] border-b-[#F3ECE4]">
          <div className="flex">
            <button
              className={`pt-3 pb-1 px-3 text-sm font-medium hover:cursor-pointer ${activeTab === "active" ? "text-[#1A2D47] border-b-3" : "text-[#8E8378]"}`}
              onClick={() => setActiveTab("active")}
            >
              Active
            </button>
            <button
              className={`pt-3 pb-1 px-2 text-sm font-medium hover:cursor-pointer ${activeTab === "resolved" ? "text-[#1A2D47] border-b-3" : "text-[#8E8378] "}`}
              onClick={() => setActiveTab("resolved")}
            >
              Resolved
            </button>
          </div>
          <div className="flex items-center px-2 py-1 bg-white border-2 rounded-lg border-[#EEE6DC]">
            {!savedTab ? (
              <Bookmark
                size={16}
                className="text-black"
                onClick={() => setSavedTab(true)}
              />
            ) : (
              <BookmarkCheck
                size={16}
                className="fill-current"
                onClick={() => setSavedTab(false)}
              />
            )}
          </div>
        </div>

        {/* List Content */}
        <div className="flex bg-white/2 overflow-y-auto customscrollbar">
          <div className="grid grid-cols-2 gap-2 mt-2 w-full">
            {renderList()}
          </div>
        </div>
      </div>

      {/* Drawer */}
      {selectedItem && selectedType && (
        <DetailDrawer
          item={selectedItem}
          type={selectedType}
          onClose={() => {
            setSelectedItem(null);
            setSelectedType(null);
          }}
        />
      )}
    </>
  );
}
