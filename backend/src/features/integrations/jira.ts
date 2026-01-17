import { logger } from '../../shared/utils/logger.js';

interface JiraRequest {
    action: string;
    query?: string;
    issueKey?: string;
    domain?: string;
}

interface JiraIssue {
    id: string;
    key: string;
    fields: {
        summary: string;
        description?: any;
        status: {
            name: string;
            statusCategory: {
                name: string;
            };
        };
        priority?: {
            name: string;
        };
        assignee?: {
            displayName: string;
            emailAddress: string;
        };
        reporter?: {
            displayName: string;
            emailAddress: string;
        };
        created: string;
        updated: string;
        project: {
            key: string;
            name: string;
        };
        issuetype: {
            name: string;
        };
    };
}

interface JiraSearchResponse {
    issues: JiraIssue[];
    total: number;
    maxResults: number;
}

interface ApiResponse {
    success: boolean;
    data?: any;
    error?: string;
}

// Store Jira domain
export function storeJiraDomain(domain: string): void {
    chrome.storage.local.set({ jiraDomain: domain }, () => {
        logger.debug('Jira domain stored in local storage.');
    });
}

// Get stored Jira domain
export function getStoredJiraDomain(): Promise<string> {
    return new Promise((resolve, reject) => {
        chrome.storage.local.get('jiraDomain', (result) => {
            if (chrome.runtime.lastError || !result.jiraDomain) {
                reject(new Error('Jira domain missing or storage error.'));
            } else {
                resolve(result.jiraDomain);
            }
        });
    });
}

// Get stored organization name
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

// Note: Cookie handling is now automatic via credentials: 'include'
// No need for manual cookie extraction

// Convert natural language query to JQL
function convertQueryToJQL(query: string): string {
    const lowerQuery = query.toLowerCase();
    
    // Common query patterns
    if (lowerQuery.includes('assigned to me') || lowerQuery.includes('my tickets') || lowerQuery.includes('my issues')) {
        return 'assignee = currentUser() AND status != "Done" ORDER BY priority DESC, created DESC';
    }
    
    if (lowerQuery.includes('open') || lowerQuery.includes('active')) {
        return 'status in ("To Do", "In Progress", "Open") ORDER BY priority DESC, created DESC';
    }
    
    if (lowerQuery.includes('resolved') || lowerQuery.includes('closed') || lowerQuery.includes('done')) {
        return 'status in ("Resolved", "Closed", "Done") ORDER BY resolved DESC';
    }
    
    if (lowerQuery.includes('high priority') || lowerQuery.includes('urgent')) {
        return 'priority in ("High", "Highest") AND status != "Done" ORDER BY created DESC';
    }
    
    if (lowerQuery.includes('recent') || lowerQuery.includes('latest')) {
        return 'created >= -7d ORDER BY created DESC';
    }
    
    // Project-specific queries
    const projectMatch = lowerQuery.match(/project\s+(\w+)/i);
    if (projectMatch) {
        const projectKey = projectMatch[1].toUpperCase();
        return `project = "${projectKey}" ORDER BY created DESC`;
    }
    
    // Bug-related queries
    if (lowerQuery.includes('bug') || lowerQuery.includes('error') || lowerQuery.includes('issue')) {
        return 'issuetype = "Bug" AND status != "Done" ORDER BY priority DESC, created DESC';
    }
    
    // Text search fallback
    return `summary ~ "${query}" OR description ~ "${query}" ORDER BY created DESC`;
}

// Search Jira issues using JQL
async function searchJiraIssues(jqlQuery: string, domain: string, maxResults: number = 50): Promise<JiraSearchResponse> {
    // Clean domain for URL construction
    const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
    
    // Use GET method with new /search/jql endpoint
    const encodedJql = encodeURIComponent(jqlQuery);
    const fieldsParam = encodeURIComponent('id,key,summary,description,status,priority,assignee,reporter,created,updated,project,issuetype');
    const endpoint = `/rest/api/3/search/jql?jql=${encodedJql}&fields=${fieldsParam}&maxResults=${maxResults}&startAt=0`;
    
    const response = await fetch(`https://${cleanDomain}${endpoint}`, {
        method: 'GET',
        headers: {
            'Accept': 'application/json',
            'X-Atlassian-Token': 'no-check'
        },
        credentials: 'include'
    });
    
    if (!response.ok) {
        const errorText = await response.text();
        const errorMessage = `HTTP ${response.status}: ${errorText}`;
        logger.error('JIRA API ERROR:', errorMessage);
        throw new Error(errorMessage);
    }
    
    return await response.json();
}

// Get individual issue details
async function getIssueDetails(issueKey: string, domain: string): Promise<JiraIssue> {
    // Clean domain for URL construction
    const cleanDomain = domain.replace(/^https?:\/\//, '').replace(/\/$/, '');
    
    const endpoint = `/rest/api/3/issue/${issueKey}?fields=id,key,summary,description,status,priority,assignee,reporter,created,updated,project,issuetype`;
    
    const response = await fetch(`https://${cleanDomain}${endpoint}`, {
        method: 'GET',
        headers: {
            'Accept': 'application/json',
            'Content-Type': 'application/json',
            'X-Atlassian-Token': 'no-check'
        },
        credentials: 'include'  // This automatically includes cookies for the domain
    });
    
    if (!response.ok) {
        const errorText = await response.text();
        const errorMessage = `HTTP ${response.status}: ${errorText}`;
        logger.error('JIRA API ERROR:', errorMessage);
        throw new Error(errorMessage);
    }
    
    return await response.json();
}

// Extract text from Atlassian Document Format (ADF)
function extractTextFromADF(adf: any): string {
    if (!adf || !adf.content) return '';
    
    let text = '';
    
    function traverse(node: any) {
        if (node.type === 'text') {
            text += node.text || '';
        } else if (node.content && Array.isArray(node.content)) {
            node.content.forEach(traverse);
        }
        if (node.type === 'paragraph') {
            text += '\n';
        }
    }
    
    if (Array.isArray(adf.content)) {
        adf.content.forEach(traverse);
    }
    
    return text.trim();
}

// Format Jira issues for response
function formatJiraIssues(issues: JiraIssue[], orgName: string): any[] {
    return issues.map(issue => {
        // Handle description field which can be null, string, or complex object
        let description = 'No description';
        if (issue.fields.description) {
            if (typeof issue.fields.description === 'string') {
                description = issue.fields.description;
            } else if (issue.fields.description.content) {
                // Handle Atlassian Document Format (ADF)
                description = extractTextFromADF(issue.fields.description);
            } else {
                description = JSON.stringify(issue.fields.description);
            }
        }
        
        return {
            id: issue.id,
            key: issue.key,
            summary: issue.fields.summary,
            description: description,
            status: {
                name: issue.fields.status.name,
                category: issue.fields.status.statusCategory.name
            },
            priority: issue.fields.priority?.name || 'No priority',
            assignee: {
                name: issue.fields.assignee?.displayName || 'Unassigned',
                email: issue.fields.assignee?.emailAddress || null
            },
            reporter: {
                name: issue.fields.reporter?.displayName || 'Unknown',
                email: issue.fields.reporter?.emailAddress || null
            },
            project: {
                key: issue.fields.project.key,
                name: issue.fields.project.name
            },
            issueType: issue.fields.issuetype.name,
            created: new Date(issue.fields.created).toISOString(),
            updated: new Date(issue.fields.updated).toISOString(),
            company: {
                name: orgName,
                domain: `${orgName}.com`
            },
            url: `https://${orgName.toLowerCase()}.atlassian.net/browse/${issue.key}`
        };
    });
}

// Search Jira with direct JQL - for LLM integration
export async function searchJiraWithJQL(
    jql: string,
    _fields?: string[], // Currently unused, available for future enhancement
    maxResults?: number
): Promise<{
    issues: any[];
    total: number;
    jqlQuery: string;
}> {
    try {
        // Get domain from storage
        const domain = await getStoredJiraDomain();
        const orgName = await getStoredOrgName();
        
        if (!domain) {
            throw new Error('Jira domain not configured. Please visit your Jira instance first.');
        }
        
        // Note: fields parameter is available for future use if needed
        // Currently using default fields defined in searchJiraIssues function
        
        // Search with direct JQL
        const searchResults = await searchJiraIssues(jql, domain, maxResults || 50);
        const formattedIssues = formatJiraIssues(searchResults.issues, orgName);
        
        logger.debug(`Jira JQL search completed: ${searchResults.total} issues found`);
        
        return {
            issues: formattedIssues,
            total: searchResults.total,
            jqlQuery: jql
        };
        
    } catch (error) {
        logger.error('Error in Jira JQL search:', error);
        throw error;
    }
}

// Fetch organization JIRA tickets from dashboard
async function fetchOrgJiraTickets(domain: string, maxResults: number = 100): Promise<JiraSearchResponse> {
    // JQL query to fetch all recent tickets from the organization
    // This gets tickets from all projects that the user has access to, not just assigned to them
    // Excludes closed/done tickets to focus on active work
    const orgJql = 'status not in ("Done", "Closed", "Resolved") OR updatedDate >= -7d ORDER BY updated DESC';
    
    return await searchJiraIssues(orgJql, domain, maxResults);
}

// Handler for organization JIRA tickets request
export function handleOrgJiraRequest(request: JiraRequest, sendResponse: (response: ApiResponse) => void) {
    (async () => {
        try {
            // Use Promise-based storage access
            const result = await new Promise<any>((resolve) => {
                chrome.storage.local.get(['jiraDomain', 'jiraOrgName', 'orgName'], resolve);
            });

            const domain = request.domain || result.jiraDomain;
            const orgName = result.jiraOrgName || result.orgName || 'Unknown';

            if (!domain) {
                sendResponse({
                    success: false,
                    error: 'Jira domain not configured. Please visit your Jira instance first.'
                });
                return;
            }

            const maxResults = 100; // Fetch more tickets for org dashboard
            const searchResults = await fetchOrgJiraTickets(domain, maxResults);
            const formattedIssues = formatJiraIssues(searchResults.issues, orgName);

            sendResponse({
                success: true,
                data: formattedIssues
            });

        } catch (error) {
            logger.error('Org Jira API Error:', error);
            sendResponse({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred'
            });
        }
    })();

    return true;
}

// Handler for my assigned JIRA tickets request
export function handleMyJiraRequest(request: JiraRequest, sendResponse: (response: ApiResponse) => void) {
    (async () => {
        try {
            // Use Promise-based storage access
            const result = await new Promise<any>((resolve) => {
                chrome.storage.local.get(['jiraDomain', 'jiraOrgName', 'orgName'], resolve);
            });

            const domain = request.domain || result.jiraDomain;
            const orgName = result.jiraOrgName || result.orgName || 'Unknown';

            if (!domain) {
                sendResponse({
                    success: false,
                    error: 'Jira domain not configured. Please visit your Jira instance first.'
                });
                return;
            }

            // JQL query to fetch all tickets assigned to current user (including resolved/closed)
            const jql = 'assignee = currentUser() ORDER BY priority DESC, updated DESC';
            const maxResults = 50;

            const searchResults = await searchJiraIssues(jql, domain, maxResults);
            const formattedIssues = formatJiraIssues(searchResults.issues, orgName);

            sendResponse({
                success: true,
                data: {
                    issues: formattedIssues,
                    total: searchResults.total,
                    jqlQuery: jql
                }
            });

        } catch (error) {
            logger.error('My Jira API Error:', error);
            sendResponse({
                success: false,
                error: error instanceof Error ? error.message : 'Unknown error occurred'
            });
        }
    })();

    return true;
}

// Main handler for Jira requests
export function handleJiraRequest(request: JiraRequest, sendResponse: (response: ApiResponse) => void) {
    chrome.storage.local.get(['jiraDomain', 'jiraOrgName', 'orgName'], async (result) => {
        try {
            const domain = request.domain || result.jiraDomain;
            const orgName = result.jiraOrgName || result.orgName || 'Unknown';
            
            if (!domain) {
                sendResponse({ 
                    success: false, 
                    error: 'Jira domain not configured. Please visit your Jira instance first.' 
                });
                return;
            }
            
            if (request.action === 'search_issues') {
                if (!request.query) {
                    sendResponse({ 
                        success: false, 
                        error: 'Search query is required.' 
                    });
                    return;
                }
                
                const jqlQuery = convertQueryToJQL(request.query);
                logger.debug('Converted query to JQL:', jqlQuery);
                
                const searchResults = await searchJiraIssues(jqlQuery, domain);
                const formattedIssues = formatJiraIssues(searchResults.issues, orgName);
                
                sendResponse({ 
                    success: true, 
                    data: { 
                        issues: formattedIssues,
                        total: searchResults.total,
                        jqlQuery: jqlQuery
                    } 
                });
                
            } else if (request.action === 'get_issue') {
                if (!request.issueKey) {
                    sendResponse({ 
                        success: false, 
                        error: 'Issue key is required.' 
                    });
                    return;
                }
                
                const issue = await getIssueDetails(request.issueKey, domain);
                const formattedIssue = formatJiraIssues([issue], orgName)[0];
                
                sendResponse({ 
                    success: true, 
                    data: { issue: formattedIssue } 
                });
                
            } else {
                sendResponse({ 
                    success: false, 
                    error: 'Action not recognized. Supported actions: search_issues, get_issue' 
                });
            }
            
        } catch (error) {
            logger.error('Jira API Error:', error);
            sendResponse({ 
                success: false, 
                error: error instanceof Error ? error.message : 'Unknown error occurred' 
            });
        }
    });
    
    return true;
}