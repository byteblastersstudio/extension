import React from "react";

export interface IncidentData {
  id: string;
  incidentNumber: number;
  title: string;
  rootCause: string;
  
  description: string;
  status: string;
  incidentKey: string;
  service: {
    id: string;
    type: string;
    name: string;
    self: string;
    htmlUrl: string;
    htmlURl?: string; 
  };
  service_url: string;
  assignedTo: string;
  assignedVia: string;
  createdAt: string;
  updatedAt: string;
  lastStatusChangeAt: string;
  resolvedAt: string;
  firstTriggerLogEntry: string;
  first_trigger_log_entry_url: string;
  alertCounts: { all: number; triggered: number; resolved: number };
  isMergeable: string;
  incidentType: string;
  escalationPolicy: {
    id: string;
    type: string;
    summary: string;
    self: string;
    htmlUrl: string;
  },
  
  teams: string;
  pendingActions: string;
  acknowledgements: string;
  priority: {
    name: string;
    color: string;
    description: string;
    htmlUrl: string;
    id: string;
  };
  urgency: string;
  summary: string | { id: string; type: string; summary: string | object ; self: string; htmlUrl: string };
  selfUrl: string;
  htmlUrl: string;
}

interface Props {
  incident: Partial<IncidentData>;
}

const IncidentDetailsCard: React.FC<Props> = ({ incident }) => {
  // Helper to render the summary field correctly.
  const renderSummary = () => {
    if (!incident.summary) return "N/A";
    if (typeof incident.summary === "object") {
      const inner = (incident.summary as any).summary;
      return typeof inner === "string" ? inner : JSON.stringify(incident.summary);
    }
    return incident.summary;
  };

  // Helper to render each field as a bullet
  const renderField = (label: string, value: React.ReactNode) => (
    <li className="list-disc list-inside">
      <span className="font-medium text-xs md:text-sm break-words">{label}:</span>
      <span className="ml-1 text-xs md:text-sm break-words">{value}</span>
    </li>
    
  );

  return (
    <div className="p-2 rounded-lg text-white shadow-md">
      <div className="flex  mb-2  w-full">
              <h1 className="text-xl text-start font-semibold mb-2">Incident summary</h1>

      </div>
      <div className="overflow-x-auto">
        <ul className="space-y-1">
          {renderField('ID', incident.id || 'N/A')}
          {renderField('Incident Number', incident.incidentNumber ?? 'N/A')}
          {renderField('Title', incident.title || 'N/A')}
          {renderField('Root Cause', incident.rootCause || 'N/A')}
          {renderField('Description', incident.description || 'N/A')}
          {renderField('Status', incident.status || 'N/A')}
          {renderField('Incident Key', incident.incidentKey || 'N/A')}
          {renderField(
            'Service',
            incident.service ? (
              <>
                <span className="break-words">{incident.service.name}</span>
                {incident.service.htmlUrl && (
                  <a
                    href={incident.service.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-1 text-xs md:text-sm underline break-words"
                  >
                    (Open)
                  </a>
                )}
              </>
            ) : (
              'N/A'
            )
          )}
          {renderField('Assigned To', incident.assignedTo || 'N/A')}
          {renderField('Assigned Via', incident.assignedVia || 'N/A')}
          {renderField('Created At', incident.createdAt || 'N/A')}
          {renderField('Updated At', incident.updatedAt || 'N/A')}
          {renderField('Last Status Change', incident.lastStatusChangeAt || 'N/A')}
          {renderField('Resolved At', incident.resolvedAt || 'N/A')}
          {renderField('Incident Type', incident.incidentType || 'N/A')}
          {renderField(
            'Escalation Policy',
            incident.escalationPolicy ? (
              <>
                <span className="break-words">{incident.escalationPolicy.summary}</span>
                {incident.escalationPolicy.htmlUrl && (
                  <a
                    href={incident.escalationPolicy.htmlUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-1 text-xs md:text-sm underline break-words"
                  >
                    (Open)
                  </a>
                )}
              </>
            ) : (
              'N/A'
            )
          )}
          {renderField('Teams', incident.teams || 'N/A')}
          {renderField('Acknowledgements', incident.acknowledgements || 'N/A')}
          {renderField('Priority Name', incident.priority?.name || 'N/A')}
          {renderField('Priority Color', incident.priority?.color || 'N/A')}
          {renderField('Priority Description', incident.priority?.description || 'N/A')}
          {renderField('Urgency', incident.urgency || 'N/A')}
          {renderField('Summary', renderSummary())}
          {renderField(
            'Self URL',
            incident.selfUrl ? (
              <a
                href={incident.selfUrl}
                target="_blank"
                rel="noreferrer"
                className="underline break-words text-xs md:text-sm"
              >
                {incident.selfUrl}
              </a>
            ) : (
              'N/A'
            )
          )}
          {renderField(
            'HTML URL',
            incident.htmlUrl ? (
              <a
                href={incident.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="underline break-words text-xs md:text-sm"
              >
                {incident.htmlUrl}
              </a>
            ) : (
              'N/A'
            )
          )}
          {renderField('Pending Actions', incident.pendingActions || 'N/A')}
          {renderField('Is Mergeable', String(incident.isMergeable ?? 'N/A'))}
          {renderField(
            'Alert Counts',
            <>All: {incident.alertCounts?.all ?? 'N/A'}, Triggered: {incident.alertCounts?.triggered ?? 'N/A'}, Resolved: {incident.alertCounts?.resolved ?? 'N/A'}</>
          )}
          {renderField(
            'Priority URL',
            incident.priority?.htmlUrl ? (
              <a
                href={incident.priority.htmlUrl}
                target="_blank"
                rel="noreferrer"
                className="underline break-words text-xs md:text-sm"
              >
                {incident.priority.htmlUrl}
              </a>
            ) : (
              'N/A'
            )
          )}
          {renderField('Priority Account ID', incident.priority?.id || 'N/A')}
        </ul>
      </div>
    </div>
  );
};

export default IncidentDetailsCard;
