// integrations/pagerduty.ts

import { logger } from '../../shared/utils/logger.js';

interface ApiRequest {
    action: string;
}

interface Assignment {
    assignee: {
        id: string;
        type: string;
        summary: string;
        self: string;
        html_url: string;
    };
    at: string;
}

interface Incident {
    id: string;
    type: string;
    incident_number?: number;
    summary: string;
    title: string;
    description?: string;
    status: string;
    urgency: string;
    incident_key?: string;
    
    service: {
      id: string;
      type: string;
      summary: string;
      self: string;
      html_url: string;
    };
    
    assignments?: {
      assignee: {
        summary: string;
      }
    }[];
    
    assigned_via?: string;
    
    created_at: string;
    updated_at: string;
    last_status_change_at: string;
    resolved_at?: string;
    
    first_trigger_log_entry?: {
      id: string;
      type: string;
      summary: string;
      self: string;
      html_url: string;
    };
    
    alert_counts?: {
      all: number;
      triggered: number;
      resolved: number;
    };
    
    is_mergeable?: boolean;
    
    incident_type?: {
      name: string;
    };
    
    escalation_policy?: {
      id: string;
      type: string;
      summary: string;
      self: string;
      html_url: string;
    };
    
    teams?: {
      summary: string;
    }[];
    
    pending_actions?: {
      action: string;
    }[];
    
    acknowledgements?: {
      acknowledger: {
        summary: string;
      }
    }[];
    
    priority?: {
      id: string;
      name: string;
      color: string;
      description: string;
      html_url: string;
      account_id: string;
      created_at: string;
      updated_at: string;
      order?: number;
      schema_version?: number;
    };
    
    last_status_change_by?: {
      id: string;
      type: string;
      summary: string;
      self: string;
      html_url: string;
    };
    
    privilege: {
      role: string;
      permissions: string[];
    };
    
    self: string;
    html_url: string;
  }

interface ApiResponse {
    success: boolean;
    data?: any;
    error?: string;
}

interface UserData {
    user?: {
        id: string;
    };
}

// Function to handle PagerDuty API requests
export function handlePagerDutyRequest(request: ApiRequest, sendResponse: (response: ApiResponse) => void) {
    // Retrieve stored org name and user data from chrome storage
    chrome.storage.local.get(["orgName", "userData"], (result) => {
        const storedOrgName: string | null = result.orgName || null;
        const storedUserData: UserData | null = result.userData || null;

        if (storedOrgName && storedUserData && storedUserData.user?.id) {
            logger.debug('Using stored organization name:', storedOrgName);
            logger.debug('Using stored user data:', storedUserData);
            handlePagerDutyRequestWithData(request, storedOrgName, storedUserData, sendResponse);
        } else {
            sendResponse({ success: false, error: "Missing organization name or user data. Please visit PagerDuty incidents page." });
        }
    });
    
    // Return true to indicate we'll call sendResponse asynchronously
    return true;
}

// Function to handle PagerDuty API requests with user data
function handlePagerDutyRequestWithData(request: ApiRequest, orgName: string, userData: UserData, sendResponse: (response: ApiResponse) => void) {
  const today = new Date();
  const sevenDaysAgo = new Date(today);
  sevenDaysAgo.setDate(today.getDate() - 7);
  
  const sinceDate = sevenDaysAgo.toISOString();
  const untilDate = today.toISOString();
  
  const urls: { [key: string]: string } = {
      fetch_incidents: `https://${orgName}.pagerduty.com/api/v1/incidents?limit=50&offset=0&user_ids=&statuses%5B%5D=acknowledged&statuses%5B%5D=triggered&since=${sinceDate}&until=${untilDate}&include%5B%5D=privileges&include%5B%5D=priorities&exclude%5B%5D=subscriber_requests&sort_by=urgency%3Adesc%2Ccreated_at%3Adesc&with_suppressed=true`,
      fetch_resolved_incidents: `https://${orgName}.pagerduty.com/api/v1/incidents?limit=50&offset=0&user_ids=&statuses%5B%5D=resolved&since=${sinceDate}&until=${untilDate}&include%5B%5D=privileges&include%5B%5D=priorities&exclude%5B%5D=subscriber_requests&sort_by=urgency%3Adesc%2Ccreated_at%3Adesc&with_suppressed=true`,
      fetch_user_incident_count: `https://${orgName}.pagerduty.com/api/v1/incidents/count?assigned_to_user_ids[]=${userData.user?.id}&statuses[]=acknowledged&statuses[]=triggered&since=${sinceDate}&until=${untilDate}`,
  };

  if (request.action === "fetch_incidents") {
      fetch(urls.fetch_incidents, { credentials: "include" })
          .then((response) => response.json())
          .then((data) => {
              // Get the formatted incidents
              return formatIncidents(data.incidents);
          })
          .then((formattedIncidents) => {
              sendResponse({ success: true, data: { incidents: formattedIncidents } });
          })
          .catch((error) => {
              logger.error('Error fetching incidents:', error);
              sendResponse({ success: false, error: error.message });
          });
      return;
  }
  
  if (request.action === "fetch_resolved_incidents") {
      fetch(urls.fetch_resolved_incidents, { credentials: "include" })
          .then((response) => response.json())
          .then((data) => {
              // Get the formatted incidents
              return formatIncidents(data.incidents);
          })
          .then((formattedIncidents) => {
              sendResponse({ success: true, data: { incidents: formattedIncidents } });
          })
          .catch((error) => {
              logger.error('Error fetching resolved incidents:', error);
              sendResponse({ success: false, error: error.message });
          });
      return;
  }

  if (request.action === "fetch_user_incident_count") {
      fetch(urls.fetch_user_incident_count, { credentials: "include" })
          .then((response) => response.json())
          .then((data) => {
              sendResponse({ success: true, data: { incident_count: data.count } });
          })
          .catch((error) => {
              logger.error('Error fetching incident count:', error);
              sendResponse({ success: false, error: error.message });
          });
      return;
  }

  if (request.action === "get_incident") {
      const incidentId = (request as any).incidentId;

      if (!incidentId) {
          sendResponse({ success: false, error: "Incident ID is required" });
          return;
      }

      // PagerDuty API endpoint to get single incident
      const incidentUrl = `https://${orgName}.pagerduty.com/api/v1/incidents/${incidentId}`;

      logger.debug('Fetching PagerDuty incident:', incidentId);

      fetch(incidentUrl, { credentials: "include" })
          .then((response) => {
              if (!response.ok) {
                  throw new Error(`Failed to fetch incident: ${response.status} ${response.statusText}`);
              }
              return response.json();
          })
          .then((data) => {
              if (!data.incident) {
                  throw new Error('Incident not found in response');
              }

              // Format the single incident
              return formatIncidents([data.incident]);
          })
          .then((formattedIncidents) => {
              sendResponse({
                  success: true,
                  data: { incident: formattedIncidents[0] }
              });
          })
          .catch((error) => {
              logger.error('Error fetching incident:', error);
              sendResponse({ success: false, error: error.message });
          });
      return;
  }

  sendResponse({ success: false, error: "Action not recognized." });
}

// Function to format incidents data for better readability
function formatIncidents(incidents: Incident[]): Promise<any[]> {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get(['orgName', 'googleName', 'googleEmail'], (result) => {
        const orgName = result.orgName || 'Unknown';
        const userName = result.googleName || 'Unknown User';
        const userEmail = result.googleEmail || 'unknown@example.com';
  
        try {
          const formattedIncidents = incidents.map((incident) => ({
            id: incident.id,
            type: incident.type,
            incidentNumber: incident.incident_number|| "Unknown",
            summary: incident.summary,
            title: incident.title,
            description: incident.description || "No description",
            status: incident.status,
            urgency: incident.urgency,
            incidentKey: incident.incident_key || "None",
  
            company: {
              name: orgName,
              domain: `${orgName}.com`,
            },
  
            user: {
              name: userName,
              email: userEmail,
            },
  
            service: {
              id: incident.service.id,
              type: incident.service.type,
              name: incident.service.summary,
              self: incident.service.self,
              htmlUrl: incident.service.html_url,
            },
  
            assignedTo: incident.assignments?.map((a) => a.assignee.summary).join(', ') || "Unassigned",
            assignedVia: incident.assigned_via,
  
            createdAt: new Date(incident.created_at).toISOString(),
            updatedAt: new Date(incident.updated_at).toISOString(),
            lastStatusChangeAt: new Date(incident.last_status_change_at).toISOString(),
            resolvedAt: incident.resolved_at ? new Date(incident.resolved_at).toISOString() : null,
  
            firstTriggerLogEntry: {
              id: incident.first_trigger_log_entry?.id || null,
              type: incident.first_trigger_log_entry?.type || null,
              summary: incident.first_trigger_log_entry?.summary || "No trigger entry",
              self: incident.first_trigger_log_entry?.self || null,
              htmlUrl: incident.first_trigger_log_entry?.html_url || null,
            },
  
            alertCounts: {
              all: incident.alert_counts?.all || 0,
              triggered: incident.alert_counts?.triggered || 0,
              resolved: incident.alert_counts?.resolved || 0,
            },
  
            isMergeable: incident.is_mergeable || false,
  
            incidentType: incident.incident_type?.name || "No incident type",
  
            escalationPolicy: {
              id: incident.escalation_policy?.id || null,
              type: incident.escalation_policy?.type || null,
              summary: incident.escalation_policy?.summary || "No policy",
              self: incident.escalation_policy?.self || null,
              htmlUrl: incident.escalation_policy?.html_url || null,
            },
  
            teams: incident.teams?.map((team) => team.summary) || [],
  
            pendingActions: incident.pending_actions?.map((action) => action.action) || [],
  
            acknowledgements: incident.acknowledgements?.map((ack) => ack.acknowledger.summary) || [],
  
            priority: {
              id: incident.priority?.id || null,
              name: incident.priority?.name || "No priority",
              color: incident.priority?.color || null,
              description: incident.priority?.description || null,
              htmlUrl: incident.priority?.html_url || null,
              accountId: incident.priority?.account_id || null,
              createdAt: incident.priority?.created_at || null,
              updatedAt: incident.priority?.updated_at || null,
            },
  
            lastStatusChangeBy: {
              id: incident.last_status_change_by?.id || null,
              type: incident.last_status_change_by?.type || null,
              summary: incident.last_status_change_by?.summary || null,
              self: incident.last_status_change_by?.self || null,
              htmlUrl: incident.last_status_change_by?.html_url || null,
            },
  
            privilege: {
              role: incident.privilege?.role || null,
              permissions: incident.privilege?.permissions || [],
            },
  
            selfUrl: incident.self,
            htmlUrl: incident.html_url,
          }));
  
          resolve(formattedIncidents);
        } catch (error) {
          logger.error('Error formatting incidents:', error);
          reject(error);
        }
      });
    });
  }
  
