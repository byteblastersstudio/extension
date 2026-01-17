import React, { useState, useEffect } from "react";
import { X, Loader, Share2, MessageSquare, ExternalLink } from "lucide-react";
import high from "../../svgs/critical.svg";
import medium from "../../svgs/Medium.svg";
import low from "../../svgs/low.svg";
import MarkdownAccordion from "../MarkdownAccordion";
import MarkdownPreview from "@uiw/react-markdown-preview";

export interface Incident {
  id: string;
  title: string;
  description: string;
  urgency: string;
  createdAt: string;
  incidentNumber: number;
  assignedTo: string;
  status?: string;
  [key: string]: any;
}

export interface Ticket {
  id: string;
  key: string;
  summary: string;
  description?: string;
  priority: string;
  created?: string;
  status: { category?: string; name?: string };
  issueType?: string;
  reporter: { name?: string; email?: string };
  assignee: { name?: string; email?: string };
  url?: string;
  // Added missing properties to match Redux TicketState
  company: { domain?: string; name?: string };
  project: { key: string; name?: string };
  updated?: string;
  isSaved?: boolean;
  [key: string]: any;
}
interface LogEntry {
  eventId: string;
  datadogIndex: string;
  event: {
    randomDraw: number;
    status: string;
    timestamp: number;
    message: string;
    custom?: {
      lambda?: {
        arn?: string;
        request_id?: string;
      };
      aws?: {
        invoked_function_arn?: string;
        function_version?: string;
        awslogs?: {
          owner?: string;
          logGroup?: string;
          logStream?: string;
        };
      };
    };
  };
}

interface ApiResponse {
  response?: string;
  error?: string;
  answer?: string;
  data?: any;
  success: boolean;
}

const sendMessage = (message: object): Promise<ApiResponse> => {
  return new Promise((resolve, reject) => {
    if (!chrome || !chrome.runtime || !chrome.runtime.id) {
      return reject(new Error("Chrome runtime is not available."));
    }
    chrome.runtime.sendMessage(message, (response: ApiResponse) => {
      if (chrome.runtime.lastError) return reject(chrome.runtime.lastError);
      if (response && response.success === false) return reject(response);
      resolve(response);
    });
  });
};

function decodeUtfEmojis(text: string): string {
  try {
    let decoded = text.replace(/\\u[0-9a-fA-F]{4}/g, (match) => {
      const codePoint = parseInt(match.slice(2), 16);
      return String.fromCharCode(codePoint);
    });
    if (decoded.includes("ð") || decoded.includes("\u0000")) {
      decoded = decodeURIComponent(escape(decoded));
    }
    return decoded;
  } catch (error) {
    return text;
  }
}

function extractAnswer(raw: string): string {
  const parts = raw.split(/Answer:\s*/);
  const answer =
    parts.length > 1 ? parts.slice(1).join("Answer:").trim() : raw.trim();
  const noLeadingFence = answer.replace(/^```(?:\w*\n)?\s*/, "");
  const noTrailingFence = noLeadingFence.replace(/\s*```$/, "");
  return decodeUtfEmojis(noTrailingFence.trim());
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

// --- Component ---

interface DetailDrawerProps {
  item: Incident | Ticket;
  type: "incident" | "ticket";
  onClose: () => void;
}

const DetailDrawer: React.FC<DetailDrawerProps> = ({ item, type, onClose }) => {
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [rca, setRca] = useState<string>("");
  const [loadingRca, setLoadingRca] = useState(false);
  const [chatId, setChatId] = useState<string>("");
  const [combinePayload, setCombinePayload] = useState<string>("");
  const [getLogs, setGetLogs] = useState(true);

  useEffect(() => {
    chrome.storage.local.get("GetLogs", (res) => {
      setGetLogs(res.GetLogs ?? true);
    });

    const initDrawer = async () => {
      chrome.runtime.sendMessage({ type: "chat_create" }, (response) => {
        if (response && response.success) {
          setChatId(response.data.chat_id);
        }
      });

      if (getLogs) {
        let timestamp: number = 0;
        if (type === "incident")
          timestamp = new Date((item as Incident).createdAt).getTime();
        else
          timestamp = new Date(
            (item as Ticket).created || Date.now()
          ).getTime();

        try {
          const logsRes: any = await sendMessage({
            action: "fetchDatadogLogs",
            from: timestamp - 5 * 60 * 1000,
            to: timestamp + 1 * 60 * 1000,
          });

          const fetchedLogs = logsRes.data || [];
          setLogs(fetchedLogs);

          // Prepare context for RCA
          const payload = JSON.stringify({ ...item, logs: fetchedLogs });
          setCombinePayload(payload);
        } catch (e) {
          console.error("Log fetch failed", e);
          const payload = JSON.stringify({ ...item, logs: [] });
          setCombinePayload(payload);
        }
      } else {
        const payload = JSON.stringify({ ...item, logs: [] });
        setCombinePayload(payload);
      }
    };

    initDrawer();
  }, [item, type, getLogs]);

  useEffect(() => {
    if (!combinePayload || !chatId) return;
    const msg = `Store and analyse these details for future reference ${combinePayload}`;
    sendMessage({ type: "chat", chatId, message: msg }).catch(console.error);
  }, [combinePayload, chatId]);

  const handleGetRCA = async () => {
    if (!chatId || !combinePayload) return;
    setLoadingRca(true);
    try {
      const msg = `Please provide me the RCA for ${combinePayload}`;
      const response = await sendMessage({
        type: "chat",
        chatId,
        message: msg,
      });
      if (response.success) {
        setRca(extractAnswer(response.answer || "No response"));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRca(false);
    }
  };

  const isTicket = type === "ticket";
  const data = item as any;

  const urgency = isTicket ? data.priority : data.urgency;
  const title = isTicket ? data.summary : data.title;
  const id = isTicket ? data.key || data.id : data.incidentNumber || data.id;
  const date = isTicket ? data.created : data.createdAt;
  const description = data.description || "No description provided.";

  const reporterName = isTicket ? data.reporter?.name || "Unknown" : "System";
  const assigneeName = isTicket
    ? data.assignee?.name || "Unassigned"
    : data.assignedTo || "Unassigned";

  const status = isTicket
    ? data.status?.name || data.status?.category || "Active"
    : data.status || "Active";
  const issueType = isTicket ? data.issueType || "Task" : "Incident";
  const jiraUrl = isTicket ? data.url : null;

  return (
    <>
      <div
        className="fixed inset-0 bg-black/30 backdrop-blur-[1px] transition-opacity"
        onClick={onClose}
      />
      <div
        className="fixed bottom-0 left-0 right-0 z-50 bg-[#FAF6F1] rounded-t-[20px] shadow-[0_-4px_20px_rgba(0,0,0,0.1)]
                      max-h-[85vh] flex flex-col transition-transform duration-300 transform translate-y-0 animate-slide-up"
      >
        <div className="flex items-start justify-between p-4 border-b border-gray-200 bg-white rounded-t-[20px]">
          <div className="flex-1 pr-4">
            <div className="flex items-center gap-2 mb-1">
              <h2 className="text-lg font-bold text-gray-900 line-clamp-1">
                {title}
              </h2>
              <div
                className={`px-2 py-0.5 rounded-full text-[10px] font-bold border flex items-center gap-1
                ${
                  String(urgency).toLowerCase().includes("high") ||
                  String(urgency).toLowerCase().includes("critical")
                    ? "bg-red-100 text-red-600 border-red-200"
                    : "bg-blue-100 text-blue-600 border-blue-200"
                }`}
              >
                <div
                  className={`w-1.5 h-1.5 rounded-full ${String(urgency).toLowerCase().includes("high") ? "bg-red-500" : "bg-blue-500"}`}
                ></div>
                {urgency}
              </div>
            </div>
            <div className="flex items-center gap-3">
              <p className="text-xs text-gray-500">
                Reported {getTimePassedString(date)}
              </p>
              {jiraUrl && (
                <a
                  href={jiraUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="flex items-center text-xs text-blue-600 hover:underline"
                >
                  Open in Jira <ExternalLink size={10} className="ml-1" />
                </a>
              )}
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded-full transition-colors"
          >
            <X size={20} className="text-gray-500" />
          </button>
        </div>

        <div className="overflow-y-auto p-4 space-y-5 custom-scrollbar flex-1 bg-[#FAF6F1]">
          <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              {isTicket ? "Ticket Overview" : "Incident Overview"}
            </h3>
            <div className="grid grid-cols-4 gap-4">
              <div>
                <p className="text-[10px] text-gray-400 mb-0.5">ID</p>
                <p className="text-sm font-medium text-gray-800 break-all">
                  {id}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 mb-0.5">Type</p>
                <p className="text-sm font-medium text-gray-800 capitalize">
                  {issueType}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 mb-0.5">Priority</p>
                <p className="text-sm font-medium text-gray-800 capitalize">
                  {urgency}
                </p>
              </div>
              <div>
                <p className="text-[10px] text-gray-400 mb-0.5">Status</p>
                <p className="text-sm font-medium text-gray-800 capitalize">
                  {status}
                </p>
              </div>
            </div>
          </div>

          <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
              Description
            </h3>
            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-wrap max-h-32 overflow-y-auto custom-scrollbar">
              {description}
            </p>
          </div>

          <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100">
            <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-3">
              People
            </h3>
            <div className="flex gap-4">
              <div className="flex-1 bg-gray-50 p-2 rounded-lg flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-purple-100 flex items-center justify-center text-purple-600 text-xs font-bold">
                  {reporterName.charAt(0).toUpperCase()}
                </div>
                <div className="overflow-hidden">
                  <p className="text-[10px] text-gray-400">Reporter</p>
                  <p className="text-xs font-medium text-gray-800 truncate">
                    {reporterName}
                  </p>
                </div>
              </div>
              <div className="flex-1 bg-gray-50 p-2 rounded-lg flex items-center gap-2">
                <div className="w-8 h-8 rounded-full bg-blue-100 flex items-center justify-center text-blue-600 text-xs font-bold">
                  {assigneeName.charAt(0).toUpperCase()}
                </div>
                <div className="overflow-hidden">
                  <p className="text-[10px] text-gray-400">Assignee</p>
                  <p className="text-xs font-medium text-gray-800 truncate">
                    {assigneeName}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {logs.length > 0 && (
            <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100">
              <h3 className="text-xs font-semibold text-gray-500 uppercase tracking-wider mb-2">
                Logs ({logs.length})
              </h3>
              <div className="bg-[#1A2D47] rounded-lg p-2 text-[10px] text-gray-300 font-mono max-h-48 overflow-y-auto custom-scrollbar space-y-3">
                {logs.map((log, i) => {
                  const evt = log.event || {};
                  const custom = evt.custom || {};
                  const aws = custom.aws || {};
                  const lambda = custom.lambda || {};

                  return (
                    <div
                      key={i}
                      className="border-b border-gray-700 pb-2 last:border-0"
                    >
                      <div className="flex justify-between text-gray-400 mb-1">
                        <span>{new Date(evt.timestamp).toLocaleString()}</span>
                        <span className="text-blue-300">{evt.status}</span>
                      </div>
                      <p className="text-white mb-1">{evt.message}</p>

                      {(lambda.arn || aws.awslogs?.logGroup) && (
                        <div className="ml-2 pl-2 border-l border-gray-600 text-gray-400 text-[9px] grid grid-cols-1 gap-0.5">
                          {lambda.arn && <div>ARN: {lambda.arn}</div>}
                          {aws.invoked_function_arn && (
                            <div>Invoked ARN: {aws.invoked_function_arn}</div>
                          )}
                          {aws.awslogs?.logGroup && (
                            <div>Group: {aws.awslogs.logGroup}</div>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {(loadingRca || rca) && (
            <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 ring-1 ring-purple-100">
              <h3 className="text-xs font-semibold text-purple-600 uppercase tracking-wider mb-2 flex items-center gap-2">
                <MessageSquare size={12} /> Root Cause Analysis
              </h3>
              {loadingRca ? (
                <div className="flex items-center justify-center py-4">
                  <Loader className="w-5 h-5 text-purple-500 animate-spin" />
                  <span className="ml-2 text-xs text-gray-500">
                    Analyzing logs & metrics...
                  </span>
                </div>
              ) : (
                <div className="prose prose-sm max-w-none text-xs text-gray-700 leading-relaxed">
                  <div className="userresponse-sofiapro min-w-0 px-0 py-1">
                    {/(^|\n)#{2,}\s/.test(rca || "") ||
                    /<accordion\s+title=/i.test(rca || "") ? (
                      <MarkdownAccordion
                        source={rca || "No response"}
                        style={{
                          padding: 0,
                          backgroundColor: "transparent",
                        }}
                      />
                    ) : (
                      <MarkdownPreview
                        source={rca || "No response"}
                        style={{
                          backgroundColor: "transparent",
                          padding: 0,
                        }}
                      />
                    )}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="p-4 bg-white border-t border-gray-200 flex gap-2 rounded-b-[20px]">
          {!rca && !loadingRca && (
            <button
              onClick={handleGetRCA}
              className="flex-1 bg-[#1A2D47] text-white py-2.5 rounded-lg text-sm font-medium hover:bg-[#2c4263] hover:cursor-pointer transition-colors"
            >
              Get RCA
            </button>
          )}
          {/* <button className="flex-1 bg-white border border-gray-300 text-gray-700 py-2.5 rounded-lg text-sm font-medium hover:bg-gray-50 transition-colors">
              Resolve Issue
           </button>
           <button className="px-3 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center justify-center text-gray-600">
              <Share2 size={18} />
           </button> */}
        </div>
      </div>
      <style>{`
        @keyframes slide-up {
          from { transform: translateY(100%); }
          to { transform: translateY(0); }
        }
        .animate-slide-up {
          animation: slide-up 0.3s ease-out forwards;
        }
      `}</style>
    </>
  );
};

export default DetailDrawer;
