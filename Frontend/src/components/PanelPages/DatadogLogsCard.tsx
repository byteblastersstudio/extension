import React from "react";

export interface LogEntry {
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

interface Props {
  logs: LogEntry[];
}

const DatadogLogsCard: React.FC<Props> = ({ logs }) => {
  const formatTimestamp = (ts: number) => new Date(ts).toLocaleString();

  return (
    <div className=" p-2 rounded-lg text-white  shadow-md">
        <div className="flex mb-2 w-full">
              <h1 className="text-xl text-start font-semibold mb-2"> "Log Details"</h1>

      </div>
      {logs && logs.length > 0 ? (
        <div className="space-y-4">
          {logs.map((log, index) => {
            const {
              randomDraw,
              status,
              timestamp,
              message,
              custom,
            } = log.event || {};

            return (
              <ul
                key={log.eventId}
                className=" list-disc list-inside rounded-lg shadow-sm  w-full break-words text-xs space-y-2"
              >
                <li>
                  <span className="font-medium">Event ID:</span> {log.eventId}
                </li>
                <li>
                  <span className="font-medium">Datadog Index:</span> {log.datadogIndex}
                </li>
                <li>
                  <span className="font-medium">Status:</span> {status || "N/A"}
                </li>
                <li>
                  <span className="font-medium">Timestamp:</span> {formatTimestamp(timestamp)}
                </li>
                <li>
                  <span className="font-medium">Message:</span> {message || "N/A"}
                </li>
                <li>
                  <span className="font-medium">Random Draw:</span>{' '}
                  {randomDraw !== undefined ? randomDraw : "N/A"}
                </li>
                <li>
                  <span className="font-medium">Lambda ARN:</span>{' '}
                  {custom?.lambda?.arn || "N/A"}
                </li>
                <li>
                  <span className="font-medium">Lambda Request ID:</span>{' '}
                  {custom?.lambda?.request_id || "N/A"}
                </li>
                <li>
                  <span className="font-medium">Function Version:</span>{' '}
                  {custom?.aws?.function_version || "N/A"}
                </li>
                <li>
                  <span className="font-medium">Invoked Function ARN:</span>{' '}
                  {custom?.aws?.invoked_function_arn || "N/A"}
                </li>
                <li>
                  <span className="font-medium">Log Details:</span>
                  <ul className="list-disc list-inside ml-4 space-y-1 break-words">
                    <li>
                      <span className="font-medium">Owner:</span>{' '}
                      {custom?.aws?.awslogs?.owner || "N/A"}
                    </li>
                    <li>
                      <span className="font-medium">Log Group:</span>{' '}
                      {custom?.aws?.awslogs?.logGroup || "N/A"}
                    </li>
                    <li>
                      <span className="font-medium">Log Stream:</span>{' '}
                      {custom?.aws?.awslogs?.logStream || "N/A"}
                    </li>
                  </ul>
                </li>
              </ul>
            );
          })}
        </div>
      ) : (
        <p className="text-xs text-center">No logs available.</p>
      )}
    </div>
  );
};

export default DatadogLogsCard;
