import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  useNotification,
  IncidentInfo,
  TicketInfo,
} from "../NotificationContext";

const NotificationPage: React.FC = () => {
  const navigate = useNavigate();
  const {
    notifications,
    jiranotifications,
    clearNotifications,
  } = useNotification();

  const [activeIndex, setActiveIndex] = useState<number>(0);

  const allCount = (notifications?.length ?? 0) + (jiranotifications?.length ?? 0);



  const incidentsCount = notifications?.length ?? 0;
  const systemCount = jiranotifications?.length ?? 0;

  function getTimePassedString(createdAt: string) {
    const now = new Date();
    const createdDate = new Date(createdAt);
    const diffMs = now.getTime() - createdDate.getTime();
    if (diffMs < 0) return "0 minutes";

    const diffMins = Math.floor(diffMs / 60000);
    const days = Math.floor(diffMins / 1440);
    const hours = Math.floor((diffMins % 1440) / 60);
    const minutes = diffMins % 60;

    const parts: string[] = [];
    if (days > 0) parts.push(`${days} day${days > 1 ? "s" : ""}`);
    if (days == 0 && hours > 0)
      parts.push(`${hours} hr${hours > 1 ? "s" : ""}`);
    if (days == 0 && minutes > 0)
      parts.push(`${minutes} min${minutes > 1 ? "s" : ""}`);

    return parts.length > 0 ? parts.join(", ") : "0 minutes";
  }

  return (
    <div className="w-full h-screen p-4 bg-[#FDFAF7]">
      {allCount === 0 ? (
        <div className="flex flex-col justify-center items-center h-full pb-10">
          {/* Icon Container */}
          <div className="relative mb-6">
            {/* Bell Icon */}
            <svg
              width="80"
              height="80"
              viewBox="0 0 24 24"
              fill="none"
              stroke="#3b82f6"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="drop-shadow-xl"
            >
              <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" fill="#93c5fd" fillOpacity="0.2" />
              <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
            </svg>
            
            {/* Checkmark Badge */}
            <div className="absolute top-0 right-0 bg-[#1A2D47] rounded-full p-1.5 border-[3px] border-[#FDFAF7]">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </div>
          </div>

          {/* Text Content */}
          <h2 className="text-2xl font-bold text-[#1f1b16] mb-2 font-sofia">
            You're all caught up!
          </h2>
          <p className="text-[#6B6258] text-sm max-w-[300px] text-center mb-8 leading-relaxed">
            No new notifications at the moment. Meanwhile learn more about DuneWorks AI.
          </p>
          <div className="flex flex-col gap-3 w-full max-w-[220px]">
            <button
              type="button"
              onClick={()=>{
                navigate('/faq');
              }}
              className="w-full flex justify-center items-center gap-2 rounded-lg bg-[#051c36] px-4 py-2.5 text-sm font-medium text-[#FCFBFA] shadow-[0_4px_14px_rgba(5,28,54,0.2)] transition hover:bg-[#0c2a4e] hover:shadow-[0_6px_20px_rgba(5,28,54,0.3)] hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
            >
              Visit FAQ
            </button>
           
          </div>
        </div>
      ) : (
        <div className="max-w-screen-lg mx-auto h-full flex flex-col">
          <div className="flex items-center justify-between mb-2">
            <h1 className="text-[#1f1b16] text-[20px] font-bold">
              Notifications
            </h1>
          </div>
          <div className="history-tabview flex flex-1 min-h-0 flex-col overflow-hidden">
            {/* Custom Tab Navigation */}
            <div
              className="flex border-b border-[#e5ddd3] bg-transparent"
              style={{ justifyContent: "flex-start" }}
            >
              {[
                { key: "all", label: "All", count: allCount },
                { key: "incidents", label: "Incidents", count: incidentsCount },
                { key: "system", label: "System Updates", count: systemCount },
              ].map((tab, index) => (
                <button
                  key={tab.key}
                  onClick={() => setActiveIndex(index)}
                  className={`flex items-left justify-start gap-2 px-3 py-2 border-b-2 bg-transparent transition-colors cursor-pointer ${
                    activeIndex === index
                      ? "border-[#1f1b16] text-[#1A2D47]"
                      : "border-transparent text-[#8E8378] hover:text-[#1A2D47]"
                  }`}
                >
                  <span className="text-sm font-medium">{tab.label}</span>
                  <span
                    className={`inline-flex items-center justify-center w-5 h-5 text-xs font-semibold rounded-full ${
                      activeIndex === index
                        ? "bg-[#1A2D47] text-[#FCFBFA]"
                        : "bg-[#B7AB9E] text-[#FAF6F1]"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              ))}
            </div>

            {/* Tab Content */}
            <div className="flex-1 min-h-0 overflow-hidden">
              {/* All Tab Content */}
              {activeIndex === 0 && (
                <div className="flex h-full min-h-0 flex-col">
                  <div className="flex-1 overflow-y-auto custom-scrollbar mb-2 space-y-3">
                    <ul className="space-y-3 px-1 py-3">
                      {notifications?.map((inc: IncidentInfo, idx: number) => (
                        <li
                          key={`inc-${inc.incidentNumber}-${idx}`}
                          className="flex bg-[#F3ECE4] rounded-[12px] border border-[#eadfce] shadow-[0_6px_18px_rgba(31,27,22,0.06)] overflow-hidden"
                        >
                          <div
                            className="w-2"
                            style={{
                              background:
                                inc.urgency?.toLowerCase() === "high"
                                  ? "#d6615c"
                                  : inc.urgency?.toLowerCase() === "medium"
                                  ? "#e58a39"
                                  : "#2f9a5f",
                            }}
                          />
                          <div className="flex-1 p-3">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-[#1D1B19] text-[13px] font-semibold break-words">
                                  {inc.title || "New Incident"}
                                </p>
                                <p className="text-[#6B6258] text-sm break-words mt-1">
                                  {(inc as any).description ?? inc.title}
                                </p>
                              </div>
                            </div>
                            <div className="mt-3 flex items-center gap-2">
                              <button className="px-3 py-1 rounded-full bg-[#1A2D47] text-[#FCFBFA] text-xs font-semibold">
                                Primary
                              </button>
                              <button className="px-3 py-1 rounded-full bg-white/80 text-[#3f2b1d] border border-[#e5dccf] text-xs">
                                Secondary
                              </button>
                            </div>
                            <div className="mt-2 text-xs text-[#6B6258]">
                              {getTimePassedString(inc.createdAt)} ago
                            </div>
                          </div>
                        </li>
                      ))}

                      {jiranotifications?.map((t: TicketInfo, idx: number) => (
                        <li
                          key={`jira-${t.id}-${idx}`}
                          className="flex bg-[#F3ECE4] rounded-[12px] border border-[#eadfce] shadow-[0_6px_18px_rgba(31,27,22,0.06)] overflow-hidden"
                        >
                          <div
                            className="w-2"
                            style={{ background: "#1A2D47" }}
                          />
                          <div className="flex-1 p-3">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-[#1D1B19] text-[13px] font-semibold break-words">
                                  {t.summary || "System Update"}
                                </p>
                                <p className="text-[#6B6258] text-sm break-words mt-1">
                                  {(t as any).issueKey ?? ""}
                                </p>
                              </div>
                            </div>
                            <div className="mt-2 text-xs text-[#6B6258]">
                              {t?.created
                                ? `${getTimePassedString(t.created)} ago`
                                : ""}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* Incidents Tab Content */}
              {activeIndex === 1 && (
                <div className="flex h-full min-h-0 flex-col">
                  <div className="flex-1 overflow-y-auto custom-scrollbar mb-2 space-y-3">
                    <ul className="space-y-3 px-1 py-3">
                      {notifications?.map((inc: IncidentInfo, idx: number) => (
                        <li
                          key={`inc-${inc.incidentNumber}-${idx}`}
                          className="flex bg-[#F3ECE4] rounded-[12px] border border-[#eadfce] shadow-[0_6px_18px_rgba(31,27,22,0.06)] overflow-hidden"
                        >
                          <div
                            className="w-2"
                            style={{
                              background:
                                inc.urgency?.toLowerCase() === "high"
                                  ? "#d6615c"
                                  : inc.urgency?.toLowerCase() === "medium"
                                  ? "#e58a39"
                                  : "#2f9a5f",
                            }}
                          />
                          <div className="flex-1 p-3">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-[#1D1B19] text-[13px] font-semibold break-words">
                                  {inc.title || "New Incident"}
                                </p>
                                <p className="text-[#6B6258] text-sm break-words mt-1">
                                  {(inc as any).description ?? inc.title}
                                </p>
                              </div>
                            </div>
                            <div className="mt-3 flex items-center gap-2">
                              <button className="px-3 py-1 rounded-full bg-[#1A2D47] text-[#FCFBFA] text-xs font-semibold">
                                Primary
                              </button>
                              <button className="px-3 py-1 rounded-full bg-white/80 text-[#3f2b1d] border border-[#e5dccf] text-xs">
                                Secondary
                              </button>
                            </div>
                            <div className="mt-2 text-xs text-[#6B6258]">
                              {getTimePassedString(inc.createdAt)} ago
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              {/* System Updates Tab Content */}
              {activeIndex === 2 && (
                <div className="flex h-full min-h-0 flex-col">
                  <div className="flex-1 overflow-y-auto custom-scrollbar mb-2 space-y-3">
                    <ul className="space-y-3 px-1 py-3">
                      {jiranotifications?.map((t: TicketInfo, idx: number) => (
                        <li
                          key={`jira-${t.id}-${idx}`}
                          className="flex bg-[#F3ECE4] rounded-[12px] border border-[#eadfce] shadow-[0_6px_18px_rgba(31,27,22,0.06)] overflow-hidden"
                        >
                          <div
                            className="w-2"
                            style={{ background: "#1A2D47" }}
                          />
                          <div className="flex-1 p-3">
                            <div className="flex justify-between items-start gap-2">
                              <div className="min-w-0 flex-1">
                                <p className="text-[#1D1B19] text-[13px] font-semibold break-words">
                                  {t.summary || "System Update"}
                                </p>
                                <p className="text-[#6B6258] text-sm break-words mt-1">
                                  {(t as any).issueKey ?? ""}
                                </p>
                              </div>
                            </div>
                            <div className="mt-2 text-xs text-[#6B6258]">
                              {t?.created
                                ? `${getTimePassedString(t.created)} ago`
                                : ""}
                            </div>
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NotificationPage;