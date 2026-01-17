// background.ts - Updated with direct Chrome storage authentication check

import {
  storeAuthToken,
  storeRegion,
  handleDatadogRequest,
} from "../features/integrations/datadog.js";
import { handlePagerDutyRequest } from "../features/integrations/pagerduty.js";
import {
  handleJiraRequest,
  handleOrgJiraRequest,
  handleMyJiraRequest,
} from "../features/integrations/jira.js";
import {
  fetchLogsForGroup,
  fetchLogGroups,
  getStorage,
  initializeAwsClient,
} from "../features/integrations/aws.js";
import {
  startThreadMonitor,
  handleThreadMonitorAuthCheck,
} from "../features/monitoring/threadMonitor.js";
import { authService } from "../features/auth/authService.js";
import { apiClient } from "../shared/services/apiClient.js";
import { historyService } from "../features/monitoring/history-service.js";
import {
  feedbackSubmitter,
  FeedbackData,
} from "../features/feedback/feedbackSubmitter.js";
import { loginTracker } from "../features/auth/loginTracker.js";
import { incidentFetcher } from "../workers/incidentFetcher.js";
import { resolvedIncidentFetcher } from "../workers/resolvedIncidentFetcher.js";
import { datadogLogFetcher } from "../workers/logFetcher.js";
import { llmHandler, ChatbotMessage } from "../features/chat/llmHandler.js";
import { chatService } from "../features/chat/chatService.js";
import {
  logger,
  logError,
  logWarn,
  logDebug,
  logSuccess,
  logKeepalive,
  logAlarm,
  logAuth,
  logService,
  logCritical,
} from "../shared/utils/logger.js";
import { AuthProvider } from "../features/auth/authService.js";
import { SerializedFile } from "../features/chat/chatService.js";
// Interface for messages
interface AuthMessage {
  type?: string;
  action?: string;
  token?: string;
  region?: string;
  from?: string;
  to?: string;
  endpoint?: string;
  method?: "GET" | "POST" | "PUT" | "DELETE";
  body?: any;
  feedbackData?: FeedbackData;
  provider?: string; // Support for M365/Google provider selection
  query?: any; // For test messages
  // Chat operation fields
  chatId?: string;
  request?: any;
  message?: string;
  files?: SerializedFile[];
  context?: any; // Context data for chat messages (e.g., ServiceTrax ticket details)
  // Message review fields
  message_id?: string;
  like?: boolean;
  dislike?: boolean;
  // ServiceTrax fields
  ticketData?: any;
  prompt?: string;
  // Autonomous mode fields
  enabled?: boolean;
  tabId?: number;
  // Elasticsearch fields
  deploymentUrl?: string;
  deploymentId?: string;
  timestamp?: number;
}

interface ApiRequest {
  action: string;
  startTime?: number;
  endTime?: number;
}

interface AwsLogsRequest extends ApiRequest {
  action: "fetchAwsLogs";
  startTime?: number;
  endTime?: number;
}

interface AwsCredentials {
  awsAccessKey?: string;
  awsSecretKey?: string;
  awsRegion?: string;
}

// Global state for service management
let servicesStarted = false;
let periodicHistoryCheckInterval: ReturnType<typeof setInterval> | null = null;
let keepAliveInterval: ReturnType<typeof setInterval> | null = null;

// Chrome alarm names for persistent operations
const HISTORY_COLLECTION_ALARM = "historyCollectionAlarm";
const KEEPALIVE_ALARM = "keepAliveAlarm";
const JWT_REFRESH_ALARM = "jwtRefreshAlarm";
const SERVICE_HEALTH_CHECK_ALARM = "serviceHealthCheckAlarm";
const INCIDENT_FETCHER_ALARM = "incidentFetcherAlarm";
const RESOLVED_INCIDENT_FETCHER_ALARM = "resolvedIncidentFetcherAlarm";
const DATADOG_LOG_FETCHER_ALARM = "datadogLogFetcherAlarm";
const THREAD_MONITOR_AUTH_CHECK_ALARM = "threadMonitorAuthCheckAlarm";

const CONTENT_SCRIPT_FILE = "/backend/content.bundle.js";

function isRestrictedUrl(url: string | undefined): boolean {
  if (!url) return true;
  return (
    url.startsWith("chrome://") ||
    url.startsWith("chrome-extension://") ||
    url.startsWith("about:")
  );
}
//page indicator
function sendMessageToTab<TResponse>(
  tabId: number,
  message: unknown
): Promise<TResponse> {
  return new Promise((resolve, reject) => {
    try {
      chrome.tabs.sendMessage(tabId, message, (response) => {
        console.log("Response from tab:", response);
        const error = chrome.runtime.lastError;
        if (error) {
          reject(new Error(error.message));
          return;
        }
        resolve(response as TResponse);
      });
    } catch (err) {
      reject(
        err instanceof Error ? err : new Error("Failed to send message to tab")
      );
    }
  });
}

async function triggerPageActivationIndicator(
  tab: chrome.tabs.Tab
): Promise<void> {
  console.log("Triggering page activation indicator for tab:", tab);
  if (!tab.id) return;

  const payload = {
    type: "SHOW_PAGE_ACTIVE_UI",
    variant: "glow",
    durationMs: 3000,
  } as const;

  try {
    await sendMessageToTab(tab.id, payload);
  } catch (error) {
    const message = (error as Error).message || "";

    if (
      !isRestrictedUrl(tab.url) &&
      message.includes("Receiving end does not exist")
    ) {
      try {
        await chrome.scripting.executeScript({
          target: { tabId: tab.id },
          files: [CONTENT_SCRIPT_FILE],
        });
        await sendMessageToTab(tab.id, payload);
      } catch (injectError) {
        logger.debug(
          "Failed to inject content script for page activation indicator:",
          injectError
        );
      }
    } else {
      logger.debug(
        "Unable to show page activation indicator:",
        message || error
      );
    }
  }
}

function isUserLoggedIn(): Promise<boolean> {
  return new Promise((resolve) => {
    chrome.storage.local.get(["googleUserInfo", "m365UserInfo"], (result) => {
      // Handle Chrome storage errors
      if (chrome.runtime.lastError) {
        logger.error(
          "Storage error during auth check:",
          chrome.runtime.lastError
        );
        resolve(false);
        return;
      }

      try {
        // Check if either provider has user info
        const googleUserInfo = result.googleUserInfo;
        const m365UserInfo = result.m365UserInfo;

        if (!googleUserInfo && !m365UserInfo) {
          resolve(false);
          return;
        }

        // Parse and validate user info from either provider
        let isValid = false;

        if (googleUserInfo) {
          try {
            const userInfo = JSON.parse(googleUserInfo);
            isValid = !!(userInfo && userInfo.email && userInfo.name);
          } catch (error) {
            // Continue to check M365
          }
        }

        if (!isValid && m365UserInfo) {
          try {
            const userInfo = JSON.parse(m365UserInfo);
            isValid = !!(userInfo && userInfo.email && userInfo.name);
          } catch (error) {
            // Both providers failed
          }
        }

        resolve(isValid);
      } catch (error) {
        // Handle JSON parsing errors
        logger.error("Error parsing stored user info:", error);
        resolve(false);
      }
    });
  });
}

// When Action Icon is clicked
chrome.action.onClicked.addListener((tab: chrome.tabs.Tab) => {
  if (tab.id) {
    chrome.sidePanel.open({ tabId: tab.id }, () => {
      logger.debug("Side Panel Opened");
    });
  } else {
    logger.error("Unable to open side panel: Tab ID is undefined");
  }
});

function isApiRequest(
  message: ApiRequest | AuthMessage
): message is ApiRequest {
  return (message as ApiRequest).action !== undefined;
}

// Combined Message Listener
chrome.runtime.onMessage.addListener(
  (
    message: ApiRequest | AuthMessage,
    sender: chrome.runtime.MessageSender,
    sendResponse: (response: any) => void
  ) => {
    // Handling API requests (PagerDuty, Datadog, AWS, Auth related)
    if (isApiRequest(message)) {
      if (message.action === "fetch_incidents") {
        handlePagerDutyRequest(message, sendResponse);
        return true;
      } else if (message.action === "fetch_resolved_incidents") {
        handlePagerDutyRequest(message, sendResponse);
        return true;
      } else if (message.action === "get_incident") {
        handlePagerDutyRequest(message, sendResponse);
        return true;
      } else if (message.action === "fetchDatadogLogs") {
        handleDatadogRequest(message, sendResponse);
        return true;
      } else if (
        message.action === "search_issues" ||
        message.action === "get_issue"
      ) {
        handleJiraRequest(message, sendResponse);
        return true;
      } else if (message.action === "fetch_org_jira_tickets") {
        handleOrgJiraRequest(message, sendResponse);
        return true;
      } else if (message.action === "fetch_my_jira_tickets") {
        handleMyJiraRequest(message, sendResponse);
        return true;
      } else if (message.action === "fetchAwsLogs") {
        const awsMessage = message as AwsLogsRequest;
        const start = awsMessage.startTime ?? Date.now() - 24 * 60 * 60 * 1000;
        const end = awsMessage.endTime ?? Date.now();

        (async () => {
          try {
            const data = (await getStorage([
              "awsAccessKey",
              "awsSecretKey",
              "awsRegion",
            ])) as AwsCredentials;
            if (!data.awsAccessKey || !data.awsSecretKey || !data.awsRegion) {
              sendResponse({
                success: false,
                error: "Missing AWS credentials.",
              });
              return;
            }

            const client = initializeAwsClient(
              data.awsAccessKey,
              data.awsSecretKey,
              data.awsRegion
            );
            const logGroups: string[] = await fetchLogGroups(client);
            const logPromises = logGroups.map((logGroupName) =>
              fetchLogsForGroup(client, logGroupName, start, end)
            );

            const allLogs = (await Promise.all(logPromises)).flat();

            sendResponse({
              success: true,
              logs: allLogs,
            });
          } catch (error: unknown) {
            const errorMessage =
              error instanceof Error ? error.message : "Unknown error occurred";
            const errorStack = error instanceof Error ? error.stack : undefined;
            logger.error("Error fetching CloudWatch logs:", error);
            sendResponse({
              success: false,
              error: errorMessage,
              details: errorStack,
            });
          }
        })();

        return true;
      }
    }
    // Handling Auth Token and Region
    else if (message.type === "authTokenAndRegion") {
      const { token, region } = message;
      if (!token || !region) {
        sendResponse({ success: false, error: "Missing token or region" });
        return false;
      }

      Promise.all([storeAuthToken(token), storeRegion(region)])
        .then(() => sendResponse({ success: true }))
        .catch((error) => {
          logger.error("Error storing auth token and region:", error);
          sendResponse({ success: false, error: error.message });
        });

      return true;
    }
    // Handling Authentication Requests
    else if (message.type === "authenticate") {
      (async () => {
        try {
          // Support provider parameter, default to Google for backward compatibility
          const providerString = message.provider || "google";
          const provider =
            providerString === "m365" ? AuthProvider.M365 : AuthProvider.GOOGLE;
          const userInfo = await authService.authenticate(provider);
          sendResponse({
            success: true,
            user: userInfo,
          });

          // Start services immediately after successful authentication
          setTimeout(async () => {
            logger.debug(
              "Post-authentication: Starting all authenticated services..."
            );
            await startAuthenticatedServices();

            // Record login and handle first-time user experience
            await handleLoginTracking();
          }, 1000); // Reduced delay since we're using fast checks
        } catch (error: any) {
          logger.error("Authentication error:", error);
          sendResponse({
            success: false,
            error: error.message || "Authentication failed",
          });
        }
      })();
      return true;
    }
    // Check authentication status - Using fast storage check
    else if (message.type === "checkAuth") {
      (async () => {
        try {
          const isAuthenticated = await isUserLoggedIn(); // Fast storage check
          if (isAuthenticated) {
            // Only get user info if we know they're authenticated
            const userInfo = await authService.getUserInfo();
            sendResponse({
              success: true,
              authenticated: true,
              user: userInfo,
            });
          } else {
            sendResponse({
              success: true,
              authenticated: false,
            });
          }
        } catch (error: any) {
          logger.error("Error checking authentication:", error);
          sendResponse({
            success: false,
            error: error.message,
          });
        }
      })();
      return true;
    }
    // Handle logout
    else if (message.type === "logout") {
      (async () => {
        try {
          await authService.logout();

          // Stop all authenticated services
          await stopAuthenticatedServices();

          // Reset login session tracking on logout
          loginTracker.resetSession();

          sendResponse({ success: true });
        } catch (error: any) {
          logger.error("Logout error:", error);
          sendResponse({
            success: false,
            error: error.message || "Logout failed",
          });
        }
      })();
      return true;
    }
    //page indicator
    else if (message.type === "TRIGGER_PAGE_ACTIVATION_INDICATOR") {
      console.log("Received request to trigger page activation indicator");
      chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
        console.log("Active tabs found:", tabs);
        if (chrome.runtime.lastError) {
          sendResponse({
            success: false,
            error:
              chrome.runtime.lastError.message || "Unable to query active tab",
          });
          return;
        }

        const activeTab = tabs[0];
        if (!activeTab) {
          sendResponse({ success: false, error: "No active tab available" });
          return;
        }

        triggerPageActivationIndicator(activeTab)
          .then(() => {
            sendResponse({ success: true });
          })
          .catch((error: unknown) => {
            logger.error("Failed to trigger page activation indicator:", error);
            sendResponse({
              success: false,
              error:
                error instanceof Error
                  ? error.message
                  : "Unknown error triggering indicator",
            });
          });
      });
      return true;
    }
    // Handling OAuth Authentication Request
    else if (message.type === "googleAuth") {
      chrome.storage.local.get(
        ["googleAccessToken", "googleName", "googleEmail"],
        (data) => {
          if (data.googleAccessToken) {
            sendResponse({
              success: true,
              token: data.googleAccessToken,
              name: data.googleName,
              email: data.googleEmail,
            });
          } else {
            (async () => {
              try {
                const userInfo = await authService.authenticateWithGoogle();

                chrome.storage.local.get(["googleAccessToken"], (tokenData) => {
                  sendResponse({
                    success: true,
                    token: tokenData.googleAccessToken,
                    name: userInfo.name,
                    email: userInfo.email,
                  });
                });

                // Start services after Google auth
                setTimeout(async () => {
                  logger.debug(
                    "Post-Google-auth: Starting all authenticated services..."
                  );
                  await startAuthenticatedServices();

                  // Record login and handle first-time user experience
                  await handleLoginTracking();
                }, 1000);
              } catch (error: unknown) {
                logger.error("Google auth error:", error);
                sendResponse({
                  success: false,
                  error:
                    typeof error === "string" ? error : "Authentication failed",
                });
              }
            })();
          }
        }
      );
      return true;
    }
    // Handle API requests using the API client
    else if (message.type === "apiRequest") {
      const { endpoint, method, body } = message;
      if (!endpoint) {
        sendResponse({ success: false, error: "Missing API endpoint" });
        return false;
      }

      (async () => {
        try {
          let response;
          switch (method) {
            case "POST":
              response = await apiClient.post(endpoint, body);
              break;
            case "PUT":
              response = await apiClient.put(endpoint, body);
              break;
            case "DELETE":
              response = await apiClient.delete(endpoint);
              break;
            default:
              response = await apiClient.get(endpoint);
              break;
          }
          sendResponse(response);
        } catch (error: any) {
          logger.error("API request error:", error);
          sendResponse({
            success: false,
            error: error.message || "API request failed",
          });
        }
      })();
      return true;
    }
    // Handle feedback submission
    else if (message.type === "submitFeedback") {
      const { feedbackData } = message;
      if (!feedbackData) {
        sendResponse({ success: false, error: "Missing feedback data" });
        return false;
      }

      (async () => {
        try {
          const result = await feedbackSubmitter.submitFeedback(feedbackData);
          sendResponse(result);
        } catch (error: any) {
          logError("Feedback submission error:", error);
          sendResponse({
            success: false,
            error: error.message || "Failed to submit feedback",
          });
        }
      })();
      return true;
    }
    // Handle sending messages to LLM
    else if (message.type === "chat") {
      (async () => {
        try {
          if (!message.chatId || !message.message) {
            sendResponse({
              success: false,
              error: "Chat ID and message are required",
            });
            return;
          }

          // Check for autonomous mode context
          let enhancedContext = message.context || {};

          try {
            // Get the active tab's URL first
            const [activeTab] = await chrome.tabs.query({
              active: true,
              currentWindow: true,
            });

            if (!activeTab?.id || !activeTab?.url) {
              logger.debug("No active tab found, skipping autonomous context");
              throw new Error("No active tab");
            }

            const activeTabUrl = activeTab.url;
            logger.debug("Active tab URL:", activeTabUrl);

            const autonomousData = await chrome.storage.local.get([
              "autonomousModeEnabled",
              "contextCache",
              "currentPageContext",
              "lastContextState",
            ]);

            if (autonomousData.autonomousModeEnabled) {
              logger.debug(
                "🤖 Autonomous mode ENABLED, checking context for active tab"
              );

              // Try to get context for the active tab's URL from cache
              let pageContext = null;

              if (autonomousData.contextCache) {
                const cache = autonomousData.contextCache;
                const cacheEntry = cache[activeTabUrl];

                // Check if cache entry exists and is not expired
                if (cacheEntry && Date.now() < cacheEntry.expiry) {
                  pageContext = cacheEntry.content;
                  logger.debug(
                    "✅ Using cached context for active tab:",
                    activeTabUrl
                  );
                } else {
                  logger.debug("❌ Cache miss or expired for:", activeTabUrl);
                }
              } else {
                logger.debug("❌ No context cache found in storage");
              }

              // If no cached context, try to get from currentPageContext if URL matches
              if (!pageContext && autonomousData.currentPageContext) {
                const currentContext = autonomousData.currentPageContext;
                if (currentContext.url === activeTabUrl) {
                  pageContext = currentContext;
                  logger.debug(
                    "✅ Using currentPageContext for active tab (URL match)"
                  );
                } else {
                  logger.debug(
                    "❌ currentPageContext URL mismatch:",
                    currentContext.url,
                    "vs",
                    activeTabUrl
                  );
                }
              }

              // If still no context, trigger extraction for active tab
              if (!pageContext) {
                logger.debug(
                  "📡 Requesting extraction from active tab:",
                  activeTabUrl
                );

                // Helper function to send message with retry
                const sendMessageWithRetry = async (
                  maxRetries = 2,
                  delayMs = 100
                ) => {
                  for (let attempt = 0; attempt <= maxRetries; attempt++) {
                    try {
                      if (attempt > 0) {
                        logger.debug(
                          `📡 Retry attempt ${attempt}/${maxRetries} after ${delayMs}ms delay`
                        );
                        await new Promise((resolve) =>
                          setTimeout(resolve, delayMs)
                        );
                      }

                      logger.debug(
                        "📡 Sending EXTRACT_CONTENT_FOR_CHAT to tab:",
                        activeTab.id
                      );

                      const response = await chrome.tabs.sendMessage(
                        activeTab.id,
                        {
                          type: "EXTRACT_CONTENT_FOR_CHAT",
                        }
                      );

                      logger.debug(
                        "📡 Extraction response received:",
                        response
                      );

                      if (response?.success && response?.content) {
                        return response.content;
                      } else {
                        logger.debug(
                          "❌ Content script responded but no content extracted"
                        );
                        return null;
                      }
                    } catch (error) {
                      if (attempt === maxRetries) {
                        logger.debug(
                          "❌ All retry attempts failed:",
                          error.message
                        );
                        throw error;
                      }
                      logger.debug(
                        `❌ Attempt ${attempt + 1} failed:`,
                        error.message
                      );
                    }
                  }
                  return null;
                };

                try {
                  pageContext = await sendMessageWithRetry();
                  if (pageContext) {
                    logger.debug(
                      "✅ Extracted fresh context for active tab, content length:",
                      pageContext?.context?.length || 0
                    );
                  }
                } catch (extractError) {
                  logger.debug(
                    "❌ Could not communicate with content script after retries"
                  );
                  // This is normal for chrome:// pages, extension pages, etc.
                }
              }

              if (pageContext) {
                const currentUrl = pageContext.url;
                const lastState = autonomousData.lastContextState;

                // Check if we should send context (memory-aware)
                const shouldSend =
                  !lastState ||
                  lastState.chatId !== message.chatId ||
                  lastState.url !== currentUrl ||
                  Date.now() - lastState.timestamp > 600000; // 10 minutes

                if (shouldSend) {
                  // Add autonomous context
                  enhancedContext.autonomous_mode = true;
                  enhancedContext.page_context = {
                    url: pageContext.url,
                    title: pageContext.title,
                    // Use 'context' field (new) or fall back to 'text' (old)
                    content: pageContext.context || pageContext.text,
                    platform: pageContext.platform,
                    quality_score: pageContext.quality.score,
                    extractor_type: pageContext.extractorType,
                    timestamp: pageContext.timestamp,
                  };

                  // If there are headings, include them for structure
                  if (pageContext.headings?.length > 0) {
                    enhancedContext.page_context.headings =
                      pageContext.headings;
                  }

                  // If there are code blocks, include them
                  if (pageContext.codeBlocks?.length > 0) {
                    enhancedContext.page_context.code_blocks =
                      pageContext.codeBlocks;
                  }

                  // Mark context as sent
                  await chrome.storage.local.set({
                    lastContextState: {
                      chatId: message.chatId,
                      url: currentUrl,
                      timestamp: Date.now(),
                      contextSent: true,
                    },
                  });

                  logger.debug(
                    "🤖 Autonomous mode: Added page context from active tab:",
                    currentUrl
                  );
                } else {
                  logger.debug(
                    "🤖 Autonomous mode: Context already sent for this URL/chat"
                  );
                }
              } else {
                logger.debug(
                  "🤖 Autonomous mode: No context available for active tab"
                );
              }
            } else {
              logger.debug(
                "🤖 Autonomous mode DISABLED, skipping context extraction"
              );
            }
          } catch (autoError) {
            logger.error("Error checking autonomous context:", autoError);
            // Continue without autonomous context if there's an error
          }

          const result = await llmHandler.handleChatbotMessage({
            type: "send_message",
            chatId: message.chatId,
            message: message.message,
            files: message.files,
            context: enhancedContext,
          } as ChatbotMessage);
          logger.debug("Chat response:", result);
          sendResponse(result);
        } catch (error: any) {
          logError("Send message handler error:", error);
          sendResponse({
            success: false,
            error: error.message || "Failed to send message",
          });
        }
      })();
      return true;
    }
    // Handle test LLM query messages from test interface
    else if (message.type === "test_llm_query") {
      (async () => {
        try {
          const { dataCollector } = await import(
            "../features/data-collection/dataCollector.js"
          );

          const startTime = Date.now();
          const result = await dataCollector.collectDataFromLLMResponse(
            message.query
          );
          const executionTime = Date.now() - startTime;

          sendResponse({
            success: true,
            executionTime,
            result: result,
            timestamp: new Date().toISOString(),
          });
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Test query failed",
            timestamp: new Date().toISOString(),
          });
        }
      })();
      return true;
    }
    // Handle service status check from test interface
    else if (message.type === "check_service_status") {
      (async () => {
        try {
          const { dataCollector } = await import(
            "../features/data-collection/dataCollector.js"
          );

          const supportedServices = dataCollector.getSupportedServices();
          const serviceStatus = await dataCollector.getServicesStatus();

          sendResponse({
            success: true,
            data: {
              supportedServices,
              serviceStatus,
            },
          });
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to check service status",
          });
        }
      })();
      return true;
    }
    // Handle chat operations
    else if (message.type === "chat_create") {
      (async () => {
        try {
          const response = await apiClient.post("/start_chat", {}, true, true);
          sendResponse(response);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to create chat",
          });
        }
      })();
      return true;
    } else if (message.type === "chat_history") {
      (async () => {
        try {
          // Extract pagination parameters with defaults
          const page = message.request?.page || 1;
          const pageSize = message.request?.pageSize || 10;

          // Use chatService.getChatHistory instead of direct API call
          const result = await chatService.getChatHistory(page, pageSize);
          sendResponse(result);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to get chat history",
          });
        }
      })();
      return true;
    } else if (message.type === "chat_messages") {
      (async () => {
        try {
          if (!message.chatId) {
            sendResponse({
              success: false,
              error: "Chat ID is required",
            });
            return;
          }

          // Extract pagination parameters with defaults
          const page = message.request?.page || 1;
          const pageSize = message.request?.pageSize || 10;

          // This handles validation internally
          const result = await chatService.getChatMessages(
            message.chatId,
            page,
            pageSize
          );
          sendResponse(result);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to get chat messages",
          });
        }
      })();
      return true;
    } else if (message.type === "chat_switch") {
      (async () => {
        try {
          if (!message.chatId) {
            sendResponse({
              success: false,
              error: "Chat ID is required",
            });
            return;
          }
          const result = await chatService.switchToChat(message.chatId);
          sendResponse(result);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to switch to chat",
          });
        }
      })();
      return true;
    } else if (message.type === "chat_delete") {
      (async () => {
        try {
          if (!message.chatId) {
            sendResponse({
              success: false,
              error: "Chat ID is required",
            });
            return;
          }
          const result = await chatService.deleteChat(message.chatId);
          sendResponse(result);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to delete chat",
          });
        }
      })();
      return true;
    } else if (message.type === "chat_rename") {
      (async () => {
        try {
          if (!message.chatId) {
            sendResponse({
              success: false,
              error: "Chat ID is required",
            });
            return;
          }
          if (!message.request?.newTitle) {
            sendResponse({
              success: false,
              error: "New title is required",
            });
            return;
          }
          const result = await chatService.renameChat(
            message.chatId,
            message.request.newTitle
          );
          sendResponse(result);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to rename chat",
          });
        }
      })();
      return true;
    } else if (message.type === "chat_current") {
      (async () => {
        try {
          const result = await chatService.getCurrentChatInfo();
          sendResponse(result);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to get current chat info",
          });
        }
      })();
      return true;
    } else if (message.type === "message_review") {
      (async () => {
        try {
          if (!message.chatId || !message.message_id) {
            sendResponse({
              success: false,
              error: "Chat ID and message ID are required",
            });
            return;
          }
          const result = await chatService.reviewMessage(
            message.chatId,
            message.message_id,
            message.like || false,
            message.dislike || false
          );
          sendResponse(result);
        } catch (error: any) {
          sendResponse({
            success: false,
            error: error.message || "Failed to review message",
          });
        }
      })();
      return true;
    }
    // Handle ServiceTrax help request with user gesture
    else if (message.type === "openServiceTraxHelpWithGesture") {
      (async () => {
        try {
          logger.debug("Received openServiceTraxHelpWithGesture request");
          const { chatId } = message;

          // Get the tab ID from sender
          const tabId = sender.tab?.id;
          if (!tabId) {
            logger.error("No tab ID available from sender");
            sendResponse({ success: false, error: "No tab ID available" });
            return;
          }

          logger.debug("Attempting to open side panel for tab:", tabId);

          // Set a badge to indicate action is ready
          chrome.action.setBadgeText({ text: "1", tabId: tabId });
          chrome.action.setBadgeBackgroundColor({
            color: "#9333EA",
            tabId: tabId,
          });
          chrome.action.setTitle({
            title: "Click to view ServiceTrax ticket help!",
            tabId: tabId,
          });

          // Try to open side panel using action API
          try {
            await chrome.sidePanel.open({ tabId: tabId });
            logger.debug("Side panel opened successfully");

            // Send message to side panel to navigate to chat
            setTimeout(() => {
              chrome.runtime
                .sendMessage({
                  type: "navigateToChat",
                  chatId: chatId,
                })
                .catch((err) => {
                  logger.debug(
                    "Could not send navigation message to side panel:",
                    err
                  );
                });
            }, 500);

            // Clear badge on success
            chrome.action.setBadgeText({ text: "", tabId: tabId });
            chrome.action.setTitle({
              title: "Click to open side panel",
              tabId: tabId,
            });

            sendResponse({ success: true, chatId: chatId });
          } catch (error: any) {
            logger.warn("Could not auto-open side panel:", error.message);

            // Try to send navigation message anyway (in case side panel is already open)
            chrome.runtime
              .sendMessage({
                type: "navigateToChat",
                chatId: chatId,
              })
              .catch((err) => {
                logger.debug("Could not send navigation message:", err);
              });

            // Badge remains to prompt user to click
            sendResponse({
              success: true,
              chatId: chatId,
              autoOpenFailed: true,
              message: "Chat created. Please click the extension icon to open.",
            });
          }
        } catch (error: any) {
          logger.error("Error in openServiceTraxHelpWithGesture:", error);
          sendResponse({
            success: false,
            error: error.message || "Failed to open help",
          });
        }
      })();
      return true;
    }
    // Handle Jira help request with user gesture
    else if (message.type === "openJiraHelpWithGesture") {
      (async () => {
        try {
          logger.debug("Received openJiraHelpWithGesture request");
          const { chatId } = message;

          // Get the tab ID from sender
          const tabId = sender.tab?.id;
          if (!tabId) {
            logger.error("No tab ID available from sender");
            sendResponse({ success: false, error: "No tab ID available" });
            return;
          }

          logger.debug("Attempting to open side panel for tab:", tabId);

          // Set a badge to indicate action is ready
          chrome.action.setBadgeText({ text: "1", tabId: tabId });
          chrome.action.setBadgeBackgroundColor({
            color: "#9333EA",
            tabId: tabId,
          });
          chrome.action.setTitle({
            title: "Click to view Jira ticket help!",
            tabId: tabId,
          });

          // Try to open side panel using action API
          try {
            await chrome.sidePanel.open({ tabId: tabId });
            logger.debug("Side panel opened successfully");

            // Send message to side panel to navigate to chat
            setTimeout(() => {
              chrome.runtime
                .sendMessage({
                  type: "navigateToChat",
                  chatId: chatId,
                })
                .catch((err) => {
                  logger.debug(
                    "Could not send navigation message to side panel:",
                    err
                  );
                });
            }, 500);

            // Clear badge on success
            chrome.action.setBadgeText({ text: "", tabId: tabId });
            chrome.action.setTitle({
              title: "Click to open side panel",
              tabId: tabId,
            });

            sendResponse({ success: true, chatId: chatId });
          } catch (error: any) {
            logger.warn("Could not auto-open side panel:", error.message);

            // Try to send navigation message anyway (in case side panel is already open)
            chrome.runtime
              .sendMessage({
                type: "navigateToChat",
                chatId: chatId,
              })
              .catch((err) => {
                logger.debug("Could not send navigation message:", err);
              });

            // Badge remains to prompt user to click
            sendResponse({
              success: true,
              chatId: chatId,
              autoOpenFailed: true,
              message: "Chat created. Please click the extension icon to open.",
            });
          }
        } catch (error: any) {
          logger.error("Error in openJiraHelpWithGesture:", error);
          sendResponse({
            success: false,
            error: error.message || "Failed to open help",
          });
        }
      })();
      return true;
    }
    // Handle PagerDuty help request with user gesture
    else if (message.type === "openPagerDutyHelpWithGesture") {
      (async () => {
        try {
          logger.debug("Received openPagerDutyHelpWithGesture request");
          const { chatId } = message;

          // Get the tab ID from sender
          const tabId = sender.tab?.id;
          if (!tabId) {
            logger.error("No tab ID available from sender");
            sendResponse({ success: false, error: "No tab ID available" });
            return;
          }

          logger.debug("Attempting to open side panel for tab:", tabId);

          // Set a badge to indicate action is ready
          chrome.action.setBadgeText({ text: "1", tabId: tabId });
          chrome.action.setBadgeBackgroundColor({
            color: "#9333EA",
            tabId: tabId,
          });
          chrome.action.setTitle({
            title: "Click to view PagerDuty incident help!",
            tabId: tabId,
          });

          // Try to open side panel using action API
          try {
            await chrome.sidePanel.open({ tabId: tabId });
            logger.debug("Side panel opened successfully");

            // Send message to side panel to navigate to chat
            setTimeout(() => {
              chrome.runtime
                .sendMessage({
                  type: "navigateToChat",
                  chatId: chatId,
                })
                .catch((err) => {
                  logger.debug(
                    "Could not send navigation message to side panel:",
                    err
                  );
                });
            }, 500);

            // Clear badge on success
            chrome.action.setBadgeText({ text: "", tabId: tabId });
            chrome.action.setTitle({
              title: "Click to open side panel",
              tabId: tabId,
            });

            sendResponse({ success: true, chatId: chatId });
          } catch (error: any) {
            logger.warn("Could not auto-open side panel:", error.message);

            // Try to send navigation message anyway (in case side panel is already open)
            chrome.runtime
              .sendMessage({
                type: "navigateToChat",
                chatId: chatId,
              })
              .catch((err) => {
                logger.debug("Could not send navigation message:", err);
              });

            // Badge remains to prompt user to click
            sendResponse({
              success: true,
              chatId: chatId,
              autoOpenFailed: true,
              message: "Chat created. Please click the extension icon to open.",
            });
          }
        } catch (error: any) {
          logger.error("Error in openPagerDutyHelpWithGesture:", error);
          sendResponse({
            success: false,
            error: error.message || "Failed to open help",
          });
        }
      })();
      return true;
    }
    // Handle ServiceTrax help request (legacy)
    else if (message.type === "openServiceTraxHelp") {
      (async () => {
        try {
          logger.debug("Received openServiceTraxHelp request");
          const { ticketData, prompt } = message;

          // Get the tab ID from sender
          const tabId = sender.tab?.id;
          if (!tabId) {
            logger.error("No tab ID available from sender");
            sendResponse({ success: false, error: "No tab ID available" });
            return;
          }

          logger.debug("Creating new chat for ServiceTrax ticket...");

          // Create a new chat for this ticket
          const chatResponse = await apiClient.post(
            "/start_chat",
            {},
            true,
            true
          );

          if (chatResponse.success && chatResponse.data?.chat_id) {
            const newChatId = chatResponse.data.chat_id;
            logger.debug("New chat created:", newChatId);

            // Store the chat ID and prompt BEFORE opening side panel
            await new Promise<void>((resolve) => {
              chrome.storage.local.set(
                {
                  chatId: newChatId,
                  serviceTraxAutoSendPrompt: prompt,
                  serviceTraxTicketData: ticketData,
                },
                () => {
                  logger.debug("ServiceTrax data stored in chrome.storage");
                  resolve();
                }
              );
            });

            // Open the side panel
            logger.debug("Opening side panel for tab:", tabId);
            chrome.sidePanel.open({ tabId: tabId }, () => {
              if (chrome.runtime.lastError) {
                logger.error(
                  "Error opening side panel:",
                  chrome.runtime.lastError
                );
                sendResponse({
                  success: false,
                  error: chrome.runtime.lastError.message,
                });
              } else {
                logger.debug(
                  "Side panel opened successfully for ServiceTrax help"
                );
                sendResponse({ success: true, chatId: newChatId });
              }
            });
          } else {
            logger.error("Failed to create chat:", chatResponse.error);
            throw new Error(chatResponse.error || "Failed to create chat");
          }
        } catch (error: any) {
          logger.error("Error opening ServiceTrax help:", error);
          sendResponse({
            success: false,
            error: error.message || "Failed to open help",
          });
        }
      })();
      return true;
    }
    // Handle autonomous mode toggle from sidepanel
    else if (message.type === "TOGGLE_AUTONOMOUS_MODE") {
      (async () => {
        try {
          const isEnabled = message.enabled;
          logger.debug("[Background] Autonomous mode toggle:", isEnabled);

          // Notify all content scripts about the toggle
          const tabs = await chrome.tabs.query({});
          for (const tab of tabs) {
            if (tab.id) {
              try {
                await chrome.tabs.sendMessage(tab.id, {
                  type: "AUTONOMOUS_MODE_TOGGLED",
                  enabled: isEnabled,
                });
              } catch (error) {
                // Ignore errors for tabs without content scripts
                logger.debug("[Background] Could not notify tab:", tab.id);
              }
            }
          }

          sendResponse({ success: true });
        } catch (error) {
          logger.error("[Background] Error toggling autonomous mode:", error);
          sendResponse({ success: false, error: (error as Error).message });
        }
      })();
      return true;
    }
    // Handle force extraction request from sidepanel
    else if (message.type === "FORCE_EXTRACT_CONTEXT") {
      (async () => {
        try {
          const tabId = message.tabId;
          if (!tabId) {
            sendResponse({ success: false, error: "Tab ID required" });
            return;
          }

          logger.debug("[Background] Force extraction for tab:", tabId);

          // Forward message to content script
          const response = await chrome.tabs.sendMessage(tabId, {
            type: "FORCE_EXTRACT_CONTEXT",
          });

          sendResponse(response);
        } catch (error) {
          logger.error("[Background] Error forcing extraction:", error);
          sendResponse({ success: false, error: (error as Error).message });
        }
      })();
      return true;
    }

    return false;
  }
);

/**
 * SERVICE WORKER KEEPALIVE SYSTEM: Ensures all services remain active
 */
function startServiceWorkerKeepalive(): void {
  // Create multiple alarms for different services
  // VERY aggressive keepalive - Chrome terminates service workers in ~30s
  chrome.alarms.create(KEEPALIVE_ALARM, {
    delayInMinutes: 0.25, // Start in 15 seconds
    periodInMinutes: 0.33, // Every 20 seconds - very aggressive to prevent termination
  });

  // FALLBACK: Also use setInterval as backup (in case alarms fail)
  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
  }
  keepAliveInterval = setInterval(async () => {
    // Silent fallback keepalive - no console spam
    await performKeepaliveActivity();
  }, 15000); // Every 15 seconds as fallback

  chrome.alarms.create(JWT_REFRESH_ALARM, {
    delayInMinutes: 10,
    periodInMinutes: 15, // Check JWT status every 15 minutes
  });

  chrome.alarms.create(SERVICE_HEALTH_CHECK_ALARM, {
    delayInMinutes: 5,
    periodInMinutes: 15, // Health check every 15 minutes
  });

  logKeepalive(
    "Service worker keepalive system started (20-second alarms + 15-second fallback)"
  );
  logAuth("JWT refresh monitoring started");
  logService("Service health monitoring started");
}

function stopServiceWorkerKeepalive(): void {
  chrome.alarms.clear(KEEPALIVE_ALARM);
  chrome.alarms.clear(JWT_REFRESH_ALARM);
  chrome.alarms.clear(SERVICE_HEALTH_CHECK_ALARM);

  if (keepAliveInterval) {
    clearInterval(keepAliveInterval);
    keepAliveInterval = null;
  }

  logKeepalive("All keepalive alarms stopped");
}

async function performKeepaliveActivity(): Promise<void> {
  try {
    // Multiple lightweight operations to keep service worker active

    // 1. Dummy HTTP request to keep service worker active (most effective)
    try {
      await fetch("https://httpbin.org/status/200", {
        method: "HEAD", // Minimal request
        cache: "no-cache",
        signal: AbortSignal.timeout(5000), // 5 second timeout
      });
    } catch (e) {
      // Fallback to other methods if network fails
    }

    // 2. Storage operation
    await new Promise<void>((resolve) => {
      chrome.storage.local.set(
        {
          keepalive_timestamp: Date.now(),
          keepalive_count: Date.now() % 1000,
          service_worker_active: true,
          services_should_be_running: servicesStarted,
          last_keepalive_method: "http_storage",
        },
        () => {
          resolve();
        }
      );
    });

    // 3. Chrome runtime activity
    try {
      chrome.runtime.getManifest();
    } catch (e) {
      // Ignore errors
    }

    // 4. Auth service ping (silent)
    const isAuth = await isUserLoggedIn();
    if (isAuth) {
      await authService.isAuthenticated().catch(() => false);
    }

    // 5. Verify and recreate critical alarms (silent)
    chrome.alarms.getAll((alarms) => {
      const alarmNames = alarms.map((a) => a.name);

      if (isAuth && servicesStarted) {
        if (!alarmNames.includes(HISTORY_COLLECTION_ALARM)) {
          chrome.alarms.create(HISTORY_COLLECTION_ALARM, {
            delayInMinutes: 55,
            periodInMinutes: 60,
          });
          // Only log critical alarm recreation
          logAlarm("Recreated missing history collection alarm");
        }
      }
    });
  } catch (error) {
    // Silent failure - no console spam
  }
}

async function performJwtRefreshCheck(): Promise<void> {
  try {
    const isAuthenticated = await isUserLoggedIn();
    if (!isAuthenticated) {
      return;
    }

    logAuth("Performing background JWT health check...");

    // Use the improved startup check method which handles expiry and scheduling
    const checkSuccess = await authService.checkAndRefreshOnStartup();

    if (checkSuccess) {
      logAuth("JWT token status check completed successfully");
    } else {
      logWarn("JWT token check failed - user may need to re-authenticate");
    }
  } catch (error) {
    logError("JWT refresh check failed:", error);
  }
}

async function performServiceHealthCheck(): Promise<void> {
  try {
    logService("Performing service health check...");

    const isAuthenticated = await isUserLoggedIn();
    if (!isAuthenticated) {
      logger.info("User not authenticated, skipping service health check");
      return;
    }

    // Check if services are properly started
    if (!servicesStarted) {
      logWarn("Services not started, attempting to restart...");
      await startAuthenticatedServices();
    }

    // Check history service health
    try {
      const historyStats = await historyService.getProcessingStats();
      logDebug("History service health:", {
        hasInitial: historyStats.hasInitialCollection,
        totalProcessed: historyStats.totalProcessedItems,
        hoursSinceLastSuccess: historyStats.hoursSinceLastSuccess,
      });
    } catch (error) {
      logWarn("History service health check failed:", error);
    }

    // Verify alarms are still active
    chrome.alarms.getAll((alarms) => {
      const alarmNames = alarms.map((a) => a.name);
      logDebug("Active alarms:", alarmNames);

      if (!alarmNames.includes(HISTORY_COLLECTION_ALARM)) {
        logWarn("History collection alarm missing, recreating...");
        startPeriodicHistoryCheck();
      }
    });

    logSuccess("Service health check completed");
  } catch (error) {
    logger.error("Service health check failed:", error);
  }
}

/**
 * HANDLE LOGIN TRACKING: Record login and detect first-time users
 */
async function handleLoginTracking(): Promise<void> {
  try {
    // Record login and check if first-time user
    const loginResult = await loginTracker.handleExtensionStart();

    if (loginResult.loginRecorded) {
      logger.info(
        `Login recorded: ${
          loginResult.isFirstLogin ? "First time user!" : "Returning user"
        }`
      );
    }
  } catch (error) {
    logger.error("Error handling login tracking:", error);
    // Don't block extension functionality if login tracking fails
  }
}

/**
 * START AUTHENTICATED SERVICES: Only run when user is authenticated
 */
async function startAuthenticatedServices(): Promise<void> {
  try {
    logger.debug("Starting authenticated services...");

    // Quick check before starting services
    const isAuthenticated = await isUserLoggedIn();
    if (!isAuthenticated) {
      logger.warn("User not authenticated, cannot start services");
      return;
    }

    // Prevent multiple service starts
    if (servicesStarted) {
      logger.debug("Authenticated services already started");
      return;
    }

    const userInfo = await authService.getUserInfo();
    logger.debug(
      `Starting services for authenticated user: ${userInfo?.email}`
    );

    // 1. START THREAD MONITOR
    // logger.debug('Starting Thread Monitor...');
    // startThreadMonitor();

    // 2. START HISTORY SERVICE AND COLLECTION
    logger.debug("Starting History Service...");
    await historyService.initialize();

    const historyStats = await historyService.getProcessingStats();
    logger.debug("History service state:", {
      hasInitial: historyStats.hasInitialCollection,
      totalProcessed: historyStats.totalProcessedItems,
      lastSuccess: historyStats.lastSuccessfulCollection,
    });

    // Start periodic history collection
    startPeriodicHistoryCheck();

    // Start service worker keepalive system
    startServiceWorkerKeepalive();

    // Trigger immediate history collection
    setTimeout(async () => {
      await triggerHistoryCollectionSilently();
    }, 2000);

    servicesStarted = true;
    logSuccess(
      "All authenticated services started successfully with keepalive system"
    );
  } catch (error: unknown) {
    logger.error("Error starting authenticated services:", error);
  }
}

/**
 * STOP AUTHENTICATED SERVICES: Called on logout or auth failure
 */
async function stopAuthenticatedServices(): Promise<void> {
  try {
    logger.debug("Stopping authenticated services...");

    // Stop periodic history collection (both alarm and interval)
    chrome.alarms.clear(HISTORY_COLLECTION_ALARM);
    if (periodicHistoryCheckInterval) {
      clearInterval(periodicHistoryCheckInterval);
      periodicHistoryCheckInterval = null;
    }

    // Stop keepalive system
    stopServiceWorkerKeepalive();

    // Stop all fetcher alarms
    chrome.alarms.clear(INCIDENT_FETCHER_ALARM);
    chrome.alarms.clear(RESOLVED_INCIDENT_FETCHER_ALARM);
    chrome.alarms.clear(DATADOG_LOG_FETCHER_ALARM);
    chrome.alarms.clear(THREAD_MONITOR_AUTH_CHECK_ALARM);

    logService("All persistent alarms and intervals cleared");

    servicesStarted = false;
    logService("All authenticated services stopped");
  } catch (error: unknown) {
    logger.error("Error stopping authenticated services:", error);
  }
}

/**
 * FAST CHECK AND START: Check authentication and start services if needed
 */
async function checkAndStartServicesIfAuthenticated(): Promise<void> {
  try {
    logAuth("Checking authentication status on startup...");

    // Use fast direct storage check
    const isAuthenticated = await isUserLoggedIn();

    if (isAuthenticated) {
      const userInfo = await authService.getUserInfo();
      logAuth(`User is authenticated: ${userInfo?.email}`);

      // Check and refresh token if needed on startup
      await authService.checkAndRefreshOnStartup();

      // Check if services were previously running (for service worker restart scenarios)
      const storageData = await new Promise<any>((resolve) => {
        chrome.storage.local.get(["services_should_be_running"], resolve);
      });

      if (storageData.services_should_be_running && !servicesStarted) {
        logService(
          "Services were running before, restarting after service worker restart..."
        );
      }

      // Start services for already authenticated user
      await startAuthenticatedServices();

      // Record login for existing session (on extension restart)
      await handleLoginTracking();
    } else {
      logAuth("User not authenticated, services will not start");
    }
  } catch (error: unknown) {
    logError("Error checking authentication on startup:", error);
  }
}

async function triggerHistoryCollectionSilently(): Promise<void> {
  try {
    // Quick auth check before collection
    const isAuthenticated = await isUserLoggedIn();
    if (!isAuthenticated) {
      return;
    }

    const stats = await historyService.getProcessingStats();
    logger.debug("Current history processing state:", {
      hasInitial: stats.hasInitialCollection,
      hoursSinceLastSuccess: stats.hoursSinceLastSuccess,
      gapDetected: stats.gapDetected,
      nextStrategy: stats.nextCollectionStrategy?.type,
    });

    const isNeeded = await historyService.isCollectionNeeded();
    if (!isNeeded) {
      return;
    }

    const collectionStats = await historyService.collectAndSendHistory();
    await historyService.storeStats(collectionStats);

    logger.debug("History collection completed:", {
      totalItems: collectionStats.totalItems,
      batches: collectionStats.batchesSent,
      success: `${collectionStats.successful}/${collectionStats.batchesSent}`,
      userEmail: collectionStats.userEmail,
    });
  } catch (error: unknown) {
    logger.error("History collection failed:", error);
  }
}

/**
 * PERSISTENT ALARM SCHEDULING: Survives Chrome restarts
 */
function startPeriodicHistoryCheck(): void {
  // Set up persistent Chrome alarm for history collection
  chrome.alarms.create(HISTORY_COLLECTION_ALARM, {
    delayInMinutes: 55, // Start in 55 minutes to account for timing tolerance
    periodInMinutes: 60, // Repeat every hour
  });

  logAlarm(
    "Persistent history collection alarm created (60 min intervals, starting in 55 min)"
  );

  // Log next scheduled alarm time
  chrome.alarms.get(HISTORY_COLLECTION_ALARM, (alarm) => {
    if (alarm) {
      const nextTime = new Date(alarm.scheduledTime);
      logAlarm(
        "Next history collection scheduled for:",
        nextTime.toLocaleString()
      );
    }
  });
}

/**
 * Handle Chrome alarm events for persistent scheduling
 */
chrome.alarms.onAlarm.addListener(async (alarm) => {
  try {
    switch (alarm.name) {
      case HISTORY_COLLECTION_ALARM:
        logAlarm(
          "History collection alarm triggered at:",
          new Date().toLocaleString()
        );

        const isAuthenticated = await isUserLoggedIn();
        if (!isAuthenticated) {
          logWarn("User no longer authenticated, clearing history alarm");
          chrome.alarms.clear(HISTORY_COLLECTION_ALARM);
          return;
        }

        logAuth("User authenticated, checking collection strategy...");
        const stats = await historyService.getProcessingStats();
        logDebug(
          "Collection strategy:",
          stats.nextCollectionStrategy?.type,
          "-",
          stats.nextCollectionStrategy?.description
        );

        if (stats.nextCollectionStrategy?.type === "none") {
          logger.info("No collection needed at this time");
          return;
        }

        logService("Triggering history collection...");
        await triggerHistoryCollectionSilently();

        chrome.alarms.get(HISTORY_COLLECTION_ALARM, (nextAlarm) => {
          if (nextAlarm) {
            const nextTime = new Date(nextAlarm.scheduledTime);
            logAlarm(
              "Next history collection scheduled for:",
              nextTime.toLocaleString()
            );
          }
        });
        break;

      case KEEPALIVE_ALARM:
        logKeepalive(
          "Keepalive alarm triggered at:",
          new Date().toLocaleString()
        );
        await performKeepaliveActivity();

        // Check if services need to be restarted after service worker wake-up
        const keepaliveAuthCheck = await isUserLoggedIn();
        if (keepaliveAuthCheck && !servicesStarted) {
          logService(
            "Service worker woke up but services not started, restarting..."
          );
          await startAuthenticatedServices();
        }
        break;

      case JWT_REFRESH_ALARM:
        logAuth("JWT refresh alarm triggered at:", new Date().toLocaleString());
        await performJwtRefreshCheck();
        break;

      case SERVICE_HEALTH_CHECK_ALARM:
        logService(
          "Service health check alarm triggered at:",
          new Date().toLocaleString()
        );
        await performServiceHealthCheck();
        break;

      case INCIDENT_FETCHER_ALARM:
        logAlarm(
          "Incident fetcher alarm triggered at:",
          new Date().toLocaleString()
        );
        try {
          const isAuth = await isUserLoggedIn();
          if (isAuth) {
            await incidentFetcher.fetchAndSendIncidents();
          } else {
            logWarn("User not authenticated, skipping incident fetch");
          }
        } catch (error) {
          logError("Error in incident fetcher alarm:", error);
        }
        break;

      case RESOLVED_INCIDENT_FETCHER_ALARM:
        logAlarm(
          "Resolved incident fetcher alarm triggered at:",
          new Date().toLocaleString()
        );
        try {
          const resolvedAuthCheck = await isUserLoggedIn();
          if (resolvedAuthCheck) {
            await resolvedIncidentFetcher.fetchAndSendResolvedIncidents();
          } else {
            logWarn("User not authenticated, skipping resolved incident fetch");
          }
        } catch (error) {
          logError("Error in resolved incident fetcher alarm:", error);
        }
        break;

      case DATADOG_LOG_FETCHER_ALARM:
        logAlarm(
          "Datadog log fetcher alarm triggered at:",
          new Date().toLocaleString()
        );
        try {
          const datadogAuthCheck = await isUserLoggedIn();
          if (datadogAuthCheck) {
            await datadogLogFetcher.processNextItem();
          } else {
            logWarn("User not authenticated, skipping log processing");
          }
        } catch (error) {
          logError("Error in Datadog log fetcher alarm:", error);
        }
        break;

      case THREAD_MONITOR_AUTH_CHECK_ALARM:
        logAlarm(
          "Thread monitor auth check alarm triggered at:",
          new Date().toLocaleString()
        );
        try {
          // handleThreadMonitorAuthCheck();
        } catch (error) {
          logError("Error in thread monitor auth check alarm:", error);
        }
        break;

      default:
        logWarn("Unknown alarm triggered:", alarm.name);
        break;
    }
  } catch (error: unknown) {
    logError("Error during alarm handling:", alarm.name, error);
  }
});

// EXTENSION LIFECYCLE EVENTS with fast startup
chrome.runtime.onInstalled.addListener(async (details) => {
  logService("Extension installed, checking authentication...");

  // Reset login session tracking on install
  loginTracker.resetSession();

  // Immediately check and start services without delay
  await checkAndStartServicesIfAuthenticated();

  // On extension update/reload, inject content script into existing tabs
  if (details.reason === "update" || details.reason === "install") {
    logger.debug(
      "[Background] Extension updated/installed, injecting content script into existing tabs"
    );

    try {
      // Get all tabs
      const tabs = await chrome.tabs.query({});

      for (const tab of tabs) {
        // Skip chrome:// and other restricted URLs
        if (
          !tab.id ||
          !tab.url ||
          tab.url.startsWith("chrome://") ||
          tab.url.startsWith("chrome-extension://") ||
          tab.url.startsWith("about:")
        ) {
          continue;
        }

        try {
          // Check if content script is already injected
          await chrome.tabs.sendMessage(tab.id, { type: "PING" });
          logger.debug(
            `[Background] Content script already active in tab ${tab.id}`
          );
        } catch (error) {
          // Content script not active, inject it
          try {
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ["/backend/content.bundle.js"],
            });
            logger.debug(
              `[Background] Injected content script into tab ${tab.id}: ${tab.url}`
            );
          } catch (injectError) {
            logger.debug(
              `[Background] Could not inject into tab ${tab.id}: ${injectError}`
            );
          }
        }
      }
    } catch (error) {
      logger.error("[Background] Error injecting content scripts:", error);
    }
  }
});

chrome.runtime.onStartup.addListener(async () => {
  logService("Extension startup, checking authentication...");

  // Reset login session tracking on startup
  loginTracker.resetSession();

  // Immediately check and start services without delay
  await checkAndStartServicesIfAuthenticated();
});

// Critical: Add service worker activation handler
// This ensures the service worker wakes up when Chrome restarts it
chrome.runtime.onSuspend.addListener(async () => {
  logService("Service worker suspending, ensuring alarms are active...");

  // Ensure all critical alarms are still set before suspension
  const isAuthenticated = await isUserLoggedIn();
  if (isAuthenticated && servicesStarted) {
    // Re-verify critical alarms are active
    chrome.alarms.get(KEEPALIVE_ALARM, (alarm) => {
      if (!alarm) {
        chrome.alarms.create(KEEPALIVE_ALARM, {
          delayInMinutes: 1,
          periodInMinutes: 4,
        });
      }
    });
  }
});

// Handle service worker suspension and restart
chrome.runtime.onSuspendCanceled.addListener(async () => {
  logService("Service worker suspension canceled, services remain active");
});

// Ensure service worker wakes up properly from alarms
self.addEventListener("activate", (event: any) => {
  logService("Service worker activated");
  if (event.waitUntil) {
    event.waitUntil(checkAndStartServicesIfAuthenticated());
  } else {
    checkAndStartServicesIfAuthenticated();
  }
});

// CRITICAL: Immediate service worker initialization
// This runs as soon as the background script loads
(async () => {
  logService(
    "Background script loaded, performing immediate initialization..."
  );

  try {
    // Start keepalive immediately to prevent service worker termination
    chrome.alarms.create(KEEPALIVE_ALARM, {
      delayInMinutes: 0.25, // Start in 15 seconds
      periodInMinutes: 0.33, // Every 20 seconds
    });

    // Also start immediate interval-based keepalive as backup
    const immediateKeepalive = setInterval(async () => {
      await performKeepaliveActivity();
    }, 20000); // Every 20 seconds

    // Check if user is authenticated and start services immediately
    setTimeout(async () => {
      await checkAndStartServicesIfAuthenticated();
    }, 100); // Very quick startup

    logSuccess("Immediate initialization completed");
  } catch (error) {
    logError("Immediate initialization failed:", error);
  }
})();

// Enhanced Debug utilities for monitoring all services
if (typeof chrome !== "undefined" && chrome.runtime) {
  (globalThis as any).debugServices = {
    // Service management
    startServices: startAuthenticatedServices,
    stopServices: stopAuthenticatedServices,
    restartServices: async () => {
      await stopAuthenticatedServices();
      await new Promise((resolve) => setTimeout(resolve, 1000));
      await startAuthenticatedServices();
    },

    // Authentication
    checkAuth: isUserLoggedIn,
    refreshJwt: () => authService.refreshJwtInBackground(),
    checkAndRefreshOnStartup: () => authService.checkAndRefreshOnStartup(),
    getAuthToken: () => authService.getAuthToken(),
    authDebug: () => authService.debugStorage(),

    // History service
    historyStats: () => historyService.getProcessingStats(),
    triggerHistory: triggerHistoryCollectionSilently,
    resetHistory: () => historyService.resetProcessedData(),

    // Service status
    servicesRunning: () => servicesStarted,
    getServiceStatus: async () => {
      const isAuth = await isUserLoggedIn();
      const token = await authService.getAuthToken();
      const historyStats = await historyService.getProcessingStats();

      return {
        authenticated: isAuth,
        hasValidToken: !!token,
        servicesStarted: servicesStarted,
        historyService: {
          hasInitial: historyStats.hasInitialCollection,
          totalProcessed: historyStats.totalProcessedItems,
          hoursSinceLastSuccess: historyStats.hoursSinceLastSuccess,
          nextStrategy: historyStats.nextCollectionStrategy,
        },
        timestamp: new Date().toISOString(),
      };
    },

    // Alarms
    getAllAlarms: () => new Promise((resolve) => chrome.alarms.getAll(resolve)),
    clearAllAlarms: () => {
      chrome.alarms.clear(HISTORY_COLLECTION_ALARM);
      chrome.alarms.clear(KEEPALIVE_ALARM);
      chrome.alarms.clear(JWT_REFRESH_ALARM);
      chrome.alarms.clear(SERVICE_HEALTH_CHECK_ALARM);
      chrome.alarms.clear(INCIDENT_FETCHER_ALARM);
      chrome.alarms.clear(RESOLVED_INCIDENT_FETCHER_ALARM);
      chrome.alarms.clear(DATADOG_LOG_FETCHER_ALARM);
      chrome.alarms.clear(THREAD_MONITOR_AUTH_CHECK_ALARM);
    },

    // Manual triggers
    triggerKeepalive: performKeepaliveActivity,
    triggerJwtCheck: performJwtRefreshCheck,
    triggerHealthCheck: performServiceHealthCheck,

    // Login tracking
    loginTracker: loginTracker,
    getLoginStats: () => loginTracker.getLoginStats(),
  };

  // Auto-log service status every 5 minutes in development
  setInterval(async () => {
    try {
      const status = await (globalThis as any).debugServices.getServiceStatus();
      logDebug("Service Status Check:", status);
    } catch (error) {
      logWarn("Status check failed:", error);
    }
  }, 5 * 60 * 1000); // 5 minutes
}

// Re-inject content scripts on extension install/update to avoid requiring page refresh
chrome.runtime.onInstalled.addListener(async (details) => {
  if (details.reason === "install" || details.reason === "update") {
    logger.debug(
      `Extension ${details.reason}ed, re-injecting content scripts...`
    );

    try {
      // Get all tabs
      const tabs = await chrome.tabs.query({});

      // URLs that should have content scripts
      const contentScriptUrls = [
        "datadoghq.com",
        "pagerduty.com",
        "atlassian.net",
        "atlassian.com",
        "localhost:5173",
        "servicetrax.networkats.net",
      ];

      for (const tab of tabs) {
        if (!tab.id || !tab.url) continue;

        // Check if tab URL matches any content script pattern
        const shouldInject = contentScriptUrls.some((pattern) =>
          tab.url?.includes(pattern)
        );

        if (shouldInject) {
          try {
            // Re-inject content script
            await chrome.scripting.executeScript({
              target: { tabId: tab.id },
              files: ["/backend/content.bundle.js"],
            });
            logger.debug(
              `✓ Re-injected content script into tab ${tab.id}: ${tab.url}`
            );
          } catch (error: any) {
            // Ignore errors for tabs we can't access (e.g., chrome:// pages)
            if (error.message && !error.message.includes("Cannot access")) {
              logger.debug(
                `Could not inject into tab ${tab.id}: ${error.message}`
              );
            }
          }
        }
      }

      logger.debug("✓ Content script re-injection complete");
    } catch (error) {
      logger.error("Error re-injecting content scripts:", error);
    }
  }
});
