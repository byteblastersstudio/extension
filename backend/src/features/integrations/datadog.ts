import { logger } from '../../shared/utils/logger.js';

// Store Auth Token
export function storeAuthToken(token: string): void {
  chrome.storage.local.set({ DgauthToken: token }, () => {
    logger.debug('Token stored in local storage.');
  });
}

// Store Region
export function storeRegion(region: string): void {
  chrome.storage.local.set({ datadogRegion: region }, () => {
    logger.debug('Region stored in local storage.');
  });
}

// Get Stored Auth Token
export function getStoredAuthToken(): Promise<string> {
  return new Promise((resolve, reject) => {
      chrome.storage.local.get('DgauthToken', (result) => {
          if (chrome.runtime.lastError || !result.DgauthToken) {
              reject(new Error('Auth token missing or storage error.'));
          } else {
              resolve(result.DgauthToken);
          }
      });
  });
}

// Get Stored Region
export function getStoredRegion(): Promise<string> {
  return new Promise((resolve, reject) => {
      chrome.storage.local.get('datadogRegion', (result) => {
          if (chrome.runtime.lastError || !result.datadogRegion) {
              reject(new Error('Region missing or storage error.'));
          } else {
              resolve(result.datadogRegion);
          }
      });
  });
}

// Get Stored Organization Name
export function getStoredOrgName(): Promise<string> {
  return new Promise((resolve, reject) => {
      chrome.storage.local.get('orgName', (result) => {
          if (chrome.runtime.lastError) {
              reject(new Error('Storage error when retrieving organization name.'));
          } else {
              resolve(result.orgName || 'Unknown');
          }
      });
  });
}

// Define AuthMessage Interface
interface AuthMessage {
  type?: string;
  action?: string;
  token?: string;
  region?: string;
  from?: string;
  to?: string;
}

// Define LogColumn Interface
interface LogColumn {
  field: { path: string };
}

// Define LogRequestBody Interface
interface LogRequestBody {
  list: {
      columns: LogColumn[];
      sort: { time: { order: string } };
      limit: number;
      time: { from: number; to: number };
      includeEvents: boolean;
      computeCount: boolean;
      indexes: string[];
      executionInfo: Record<string, unknown>;
  };
  querySourceId: string;
  _authentication_token: string;
}

// Define the TypeScript interface for event data structure
interface EventData {
  event_id: string;
  columns: any[];
  'datadog.index': string;
  id: string;
  event: {
      random_draw: number;
      custom: {
          duration: number;
          lambda: {
              memorysize: number;
              memory_pct: number;
              memory_left: number;
              arn: string;
              request_id: string;
              billed_duration: number;
              max_memory_used: number;
          };
          service: string;
          host: string;
          id: string;
          level?: string;
          message?: string;
          aws: {
              awslogs: {
                  owner: string;
                  logGroup: string;
                  logStream: string;
              };
              invoked_function_arn: string;
              function_version: string;
          };
          timestamp: number;
      };
      source: string;
      tiebreaker: number;
      message: string;
      discovery_timestamp: number;
      tags: string[];
      ingest_size_in_bytes: number;
      source_fragment_id: string;
      service: string;
      host: string;
      id: string;
      tag: {
          forwardername: string;
          forwarder_version: string;
          account_id: string;
          'datadog.submission_auth': string;
          service: string;
          functionname: string;
          aws_account: string;
          source: string;
          sourcecategory: string;
          region: string;
          env: string;
          forwarder_memorysize: string;
      };
      status: string;
      timestamp: string;
  };
}

function formatLogData(rawData: { result: { events: EventData[] } }, orgName: string): any[] {
  // Filter the events where level is ERROR, then map to complete structure
  return rawData.result.events
      .filter(event => event.event.custom?.level?.toLowerCase() === "error"||event.event.status === "error")
      .map(event => ({
          // Event metadata
          eventId: event.event_id,
          columns: event.columns,
          datadogIndex: event['datadog.index'],
          id: event.id,
          
          // Add company information
          company: {
              name: orgName,
              domain: `${orgName}.com`,
          },
          
          event: {
              randomDraw: event.event.random_draw,
              custom: {
                  duration: event.event.custom?.duration,
                  timestamp: event.event.custom?.timestamp,
                  service: event.event.custom?.service,
                  host: event.event.custom?.host,
                  id: event.event.custom?.id,
                  level: event.event.custom?.level,
                  message: event.event.custom?.message,
                  
                  lambda: {
                      memorysize: event.event.custom?.lambda?.memorysize,
                      memory_pct: event.event.custom?.lambda?.memory_pct,
                      memory_left: event.event.custom?.lambda?.memory_left,
                      arn: event.event.custom?.lambda?.arn,
                      request_id: event.event.custom?.lambda?.request_id,
                      billed_duration: event.event.custom?.lambda?.billed_duration,
                      max_memory_used: event.event.custom?.lambda?.max_memory_used
                  },

                  aws: {
                      awslogs: {
                          owner: event.event.custom?.aws?.awslogs?.owner,
                          logGroup: event.event.custom?.aws?.awslogs?.logGroup,
                          logStream: event.event.custom?.aws?.awslogs?.logStream
                      },
                      invoked_function_arn: event.event.custom?.aws?.invoked_function_arn,
                      function_version: event.event.custom?.aws?.function_version
                  }
              },
              
              source: event.event.source,
              tiebreaker: event.event.tiebreaker,
              message: event.event.message,
              discovery_timestamp: event.event.discovery_timestamp,
              tags: event.event.tags,
              ingest_size_in_bytes: event.event.ingest_size_in_bytes,
              source_fragment_id: event.event.source_fragment_id,
              
              // Format service as an object with just the name property
              service: {
                  name: event.event.service
              },
              
              host: event.event.host,
              id: event.event.id,
              
              tag: {
                  forwardername: event.event.tag?.forwardername,
                  forwarder_version: event.event.tag?.forwarder_version,
                  account_id: event.event.tag?.account_id,
                  datadog_submission_auth: event.event.tag?.['datadog.submission_auth'],
                  service: event.event.tag?.service,
                  functionname: event.event.tag?.functionname,
                  aws_account: event.event.tag?.aws_account,
                  source: event.event.tag?.source,
                  sourcecategory: event.event.tag?.sourcecategory,
                  region: event.event.tag?.region,
                  env: event.event.tag?.env,
                  forwarder_memorysize: event.event.tag?.forwarder_memorysize
              },
              
              status: event.event.status,
              timestamp: event.event.timestamp
          }
      }));
}

// Fetch Datadog Logs
export async function fetchDatadogLogs(DgauthToken: string, region: string, from: number, to: number): Promise<any> {
  if (!DgauthToken) throw new Error('Authentication token is not available.');
  if (!region) throw new Error('Region is not available.');
  if (!from || !to) throw new Error('Time range is not provided.');

  const url = `https://${region}.datadoghq.com/api/v1/logs-analytics/list?type=logs`;

  const postBody: LogRequestBody = {
      list: {
          columns: [
              { field: { path: 'status_line' } },
              { field: { path: 'timestamp' } },
              { field: { path: 'host' } },
              { field: { path: 'service' } },
              { field: { path: 'content' } }
          ],
          sort: { time: { order: 'desc' } },
          limit: 50,
          time: { from, to },
          includeEvents: true,
          computeCount: false,
          indexes: ['*'],
          executionInfo: {}
      },
      querySourceId: 'logs_explorer',
      _authentication_token: DgauthToken
  };

  try {
    logger.debug(`Fetching Datadog logs from ${from} to ${to}...`);
      const response = await fetch(url, {
          method: 'POST',
          headers: {
              'Content-Type': 'application/json',
              'x-csrf-token': DgauthToken
          },
          body: JSON.stringify(postBody),
          credentials: 'include'
      });

      if (!response.ok) throw new Error(`Failed to fetch logs: ${response.statusText}`);

      const data = await response.json();


      // Get the organization name before formatting the data
      try {
          const orgName = await getStoredOrgName();
          // Format the data with the organization name
          const formattedData = formatLogData(data, orgName);
          return formattedData;
          
      } catch (error) {
          logger.error('Error retrieving organization name:', error);
          // Use 'Unknown' as fallback if org name retrieval fails
          const formattedData = formatLogData(data, 'Unknown');
          return formattedData;
      }
  } catch (error) {
      logger.error('Error fetching Datadog logs:', error);
      throw error;  // Ensure this error is handled in the message listener (e.g., sendResponse)
  }
}


// Search Datadog Logs with Query Support
export async function searchDatadogLogs(
    DgauthToken: string, 
    region: string, 
    query?: string,
    from?: number, 
    to?: number,
    limit?: number,
    sort?: 'asc' | 'desc',
    indexes?: string[]
): Promise<any> {
    if (!DgauthToken) throw new Error('Authentication token is not available.');
    if (!region) throw new Error('Region is not available.');

    const url = `https://${region}.datadoghq.com/api/v1/logs-analytics/list?type=logs`;

    const postBody: any = {
        list: {
            columns: [
                { field: { path: 'status_line' } },
                { field: { path: 'timestamp' } },
                { field: { path: 'host' } },
                { field: { path: 'service' } },
                { field: { path: 'content' } }
            ],
            sort: { time: { order: sort || 'desc' } },
            limit: limit || 50,
            includeEvents: true,
            computeCount: false,
            indexes: indexes || ['*'],
            executionInfo: {}
        },
        querySourceId: 'logs_explorer',
        _authentication_token: DgauthToken
    };

    // Key fix: Use 'search' object for queries
    if (query && query.trim()) {
        postBody.list.search = {
            query: query.trim()
        };
    }

    if (from !== undefined && to !== undefined) {
        postBody.list.time = { from, to };
    }

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'x-csrf-token': DgauthToken
            },
            body: JSON.stringify(postBody),
            credentials: 'include'
        });
        logger.debug('Datadog API response status:', response);
        if (!response.ok) {
            throw new Error(`Failed to search logs: ${response.status} ${response.statusText}`);
        }

        const data = await response.json();
        return data.result?.events || [];

    } catch (error) {
        logger.error('Error searching Datadog logs:', error);
        throw error;
    }
}
// Handle Datadog Request
export function handleDatadogRequest(message: AuthMessage, sendResponse: (response: any) => void) {
  Promise.all([getStoredAuthToken(), getStoredRegion()])
      .then(([token, region]) => {
          if (!token || !region) {
              sendResponse({ success: false, error: 'Authentication token or region is missing.' });
              return;
          }
          fetchDatadogLogs(token, region, Number(message.from), Number(message.to))
              .then(formattedData => sendResponse({ success: true, data: formattedData }))
              .catch(error => sendResponse({ success: false, error: error.message }));
      })
      .catch(error => {
          logger.error('Error retrieving auth token or region:', error);
          sendResponse({ success: false, error: 'Failed to retrieve authentication data. Please visit Datadog once and reload the Datadog tab.' });
      });
}