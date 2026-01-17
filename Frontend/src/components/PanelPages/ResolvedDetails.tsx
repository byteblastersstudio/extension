// ResolvedDetails.tsx
import React, { useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import IncidentDetailsCard, { IncidentData } from "./IncidentDetailCard";
import DatadogLogsCard, { LogEntry } from "./DatadogLogsCard";

const ResolvedDetails: React.FC = () => {
  // Retrieve incident details from location.state.
  // (Make sure that when navigating from ResolvedIncidents, you pass the incident in state.)
  const location = useLocation();
  const navigate = useNavigate();
  const { incident } = (location.state || {}) as { incident?: IncidentData };

  const [logs, setLogs] = useState<LogEntry[]>([]);

  useEffect(() => {
    // If we have an incident with a creation time, fetch logs relevant to that incident.
    if (incident?.createdAt) {
      const date = new Date(incident.createdAt);
      const epochMilliseconds = date.getTime();
      const toTime = epochMilliseconds + 1 * 60 * 1000;
      const fromTime = epochMilliseconds - 5 * 60 * 1000;

      const fetchLogs = () => {
        chrome.runtime.sendMessage(
          { action: "fetchDatadogLogs", from: fromTime, to: toTime },
          (response) => {
            if (response?.success) {
              setLogs(response.data);
            } else {
              // console.error("Failed to fetch logs", response);
            }
          }
        );
      };

      // Fetch logs immediately and then periodically refresh every 15 seconds.
      fetchLogs();
      const intervalId = setInterval(fetchLogs, 15000);
      return () => clearInterval(intervalId);
    }
  }, [incident]);

  return (
    <div className="max-w-4xl mx-auto p-4 md:p-6 bg-gray-900 rounded-lg shadow-lg h-[80vh] flex flex-col">
      {/* Header Section */}
      <div className="mb-4">
        <h1 className="text-2xl font-bold text-white">Resolved Incident Details</h1>
        {incident && (
          <p className="text-gray-400 text-sm">
            Incident Number: {incident.incidentNumber}
          </p>
        )}
      </div>

      {/* Main Content Area */}
      <div className="flex-1 overflow-y-auto space-y-4">
        {incident ? (
          <IncidentDetailsCard incident={incident} />
        ) : (
          <p className="text-gray-400">No incident details available.</p>
        )}

        {/* Log Details Section */}
        <DatadogLogsCard logs={logs} />
      </div>

      {/* Footer with a Back Button */}
      <div className="mt-4 flex justify-center">
        <button
          className="bg-blue-600 text-white px-6 py-3 rounded-md hover:bg-blue-700 transition-colors"
          onClick={() => navigate(-1)}
        >
          Back to Resolved Incidents
        </button>
      </div>
    </div>
  );
};

export default ResolvedDetails;
