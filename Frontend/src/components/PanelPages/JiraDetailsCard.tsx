import React from "react";
export interface TicketsData {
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

interface Props {
  ticket: Partial<TicketsData>;
  baseJiraUrl?: string;
}

const formatDate = (d?: string) => {
  if (!d) return "N/A";
  try {
    const dt = new Date(d);
    if (isNaN(dt.getTime())) return d; 
    return dt.toLocaleString();
  } catch {
    return d;
  }
};

const renderField = (label: string, value: React.ReactNode) => (
  <li className="list-disc list-inside" key={label}>
    <span className="font-medium text-xs md:text-sm break-words">{label}:</span>
    <span className="ml-1 text-xs md:text-sm break-words">{value}</span>
  </li>
);

const renderArray = (arr?: any[] | string) => {
  if (!arr) return "N/A";
  if (Array.isArray(arr)) {
    if (arr.length === 0) return "N/A";
    return arr.join(", ");
  }
   
  if (typeof arr === "string") return arr;
  return String(arr);
};

const extractSummary = (summary?: any) => {
  if (!summary) return "N/A";
  if (typeof summary === "string") return summary;
  if (typeof summary === "object") return summary.summary ?? JSON.stringify(summary);
  return String(summary);
};



const TicketDetailsCard: React.FC<Props> = ({ ticket, baseJiraUrl }) => {
  const keyOrId = String(ticket.id) || String(ticket.key) ||"";
  const openUrl =
    ticket.url || (baseJiraUrl && keyOrId ? `${baseJiraUrl.replace(/\/$/, "")}/browse/${keyOrId}` : undefined);


  // description fallback: prefer descriptionPlain, but also accept "description" if present
  const description =
    ticket.description ?? (ticket as any).description ?? (ticket as any).fields?.description ?? "";

  // due/created/updated may live at top level or inside fields; try both
  
  const createdAt = ticket.created ?? (ticket as any).fields?.created ?? (ticket as any).created;
  const updatedAt = ticket.updated ?? (ticket as any).fields?.updated ?? (ticket as any).updated;

  return (
    <div className="p-3 pt-0 rounded-lg text-white shadow-md bg-[rgba(20,22,50,0.4)]">
      <div className="flex justify-between items-start mb-2 w-full">
        <div>
          <h1 className="text-lg font-semibold">Ticket details</h1>
          <p className="text-xs text-gray-300 mt-1">Detailed view of the selected Jira ticket</p>
        </div>
        {openUrl && (
          <a href={openUrl} target="_blank" rel="noreferrer" className="text-xs underline text-gray-200">
            Open in Jira
          </a>
        )}
      </div>

      <div className="overflow-x-auto">
        <ul className="space-y-1">
          {renderField("ID", ticket.id ?? "N/A")}
          {renderField("Key", ticket.key ?? ticket.key ?? "N/A")}
          {renderField("Jira ID", ticket.id ?? "N/A")}
          {renderField("Summary", extractSummary(ticket.summary))}
          {renderField("Type", ticket.issueType ?? "N/A")}
          {renderField("Priority", ticket.priority ?? "N/A")}
          {renderField("Status", ticket.status?.category ?? "N/A")}
          {renderField("Reporter", ticket.reporter?.name ?? "N/A")}
          {renderField(
            "Assignee",
            ticket.assignee
              ? `${ticket.assignee.name ?? "-"}${ticket.assignee.email ? ` (${ticket.assignee.email})` : ""}`
              : "Unassigned"
          )}

          {renderField("Created At", formatDate(createdAt))}
          {renderField("Updated At", formatDate(updatedAt))}

          {renderField(
            "Description",
            description ? (
              <div className="whitespace-pre-wrap break-words text-xs md:text-sm">{description}</div>
            ) : (
              "N/A"
            )
          )}

       
        </ul>
      </div>
    </div>
  );
};

export default TicketDetailsCard;
