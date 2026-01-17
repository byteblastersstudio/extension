import { logger } from "../shared/utils/logger.js";
import {
  ServiceManager,
  PagerDutyService,
  DatadogService,
  JiraService,
  ServiceTraxService,
} from "./services/index.js";
import { AutonomousModeManager } from "../features/autonomous-mode/index.js";
import { PageActivationIndicator } from "../features/page-activation/PageActivationIndicator.js";

// Detect if extension context is invalidated (e.g., after extension reload)
function isExtensionContextValid(): boolean {
  try {
    return !!chrome.runtime?.id;
  } catch {
    return false;
  }
}

// Stop all activities if extension context becomes invalid
function checkContextAndStop(): boolean {
  if (!isExtensionContextValid()) {
    logger.debug("Extension context invalidated, stopping content script");
    (window as any).hasRun = false;
    return true;
  }
  return false;
}

if (!(window as any).hasRun) {
  (window as any).hasRun = true;

  // Check context validity periodically
  const contextCheckInterval = setInterval(() => {
    if (checkContextAndStop()) {
      clearInterval(contextCheckInterval);
    }
  }, 1000);

  // Initialize Service Manager
  const serviceManager = new ServiceManager();

  // Register all services
  serviceManager.registerService(new PagerDutyService());
  serviceManager.registerService(new DatadogService());
  serviceManager.registerService(new JiraService());
  serviceManager.registerService(new ServiceTraxService());

  // Initialize all services
  serviceManager.initializeAll();

  // Initialize Autonomous Mode Manager
  const autonomousModeManager = new AutonomousModeManager();
  const pageActivationIndicator = new PageActivationIndicator();
  autonomousModeManager.initialize().catch((error) => {
    logger.error("Failed to initialize autonomous mode:", error);
  });

  // Listen for authentication changes to refresh service tokens
  chrome.storage.onChanged.addListener((changes, areaName) => {
    if (areaName === "local") {
      // Check if user just logged in (auth token was added)
      if (
        changes.authToken &&
        changes.authToken.newValue &&
        !changes.authToken.oldValue
      ) {
        logger.info("User logged in, refreshing service tokens...");

        // Get active services and trigger data extraction
        const activeServices = serviceManager.getActiveServices();
        activeServices.forEach((service) => {
          logger.debug(`Refreshing ${service.name} tokens after login`);
          service.extractData();
        });
      }
    }
  });

  // Store service manager and autonomous mode manager globally for debugging/testing
  (window as any).__serviceManager = serviceManager;
  (window as any).__autonomousModeManager = autonomousModeManager;
  (window as any).__pageActivationIndicator = pageActivationIndicator;

  // Message listener for sidepanel and other communications
  chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
    if (checkContextAndStop()) {
      return false;
    }

    // Handle PING to check if content script is active
    if (message.type === "PING") {
      logger.debug("[Content] 📡 Received PING, responding with active status");
      sendResponse({ success: true, active: true });
      return false;
    }

    // Handle autonomous mode toggle from background
    if (message.type === "AUTONOMOUS_MODE_TOGGLED") {
      logger.debug("[Content] Autonomous mode toggled:", message.enabled);

      if (message.enabled) {
        // Re-initialize autonomous mode manager if needed
        autonomousModeManager.initialize().catch((error) => {
          logger.error(
            "[Content] Failed to initialize autonomous mode:",
            error
          );
        });
      } else {
        // Cleanup autonomous mode if disabled
        autonomousModeManager.cleanup();
      }

      sendResponse({ success: true });
      return false;
    }

    // Handle force extraction request from sidepanel
    if (message.type === "FORCE_EXTRACT_CONTEXT") {
      logger.debug("[Content] Force extraction requested from sidepanel");

      autonomousModeManager
        .extractContent()
        .then((content) => {
          if (content) {
            logger.debug("[Content] Force extraction completed successfully");
            sendResponse({ success: true, content });
          } else {
            logger.warn("[Content] Force extraction returned no content");
            sendResponse({ success: false, error: "No content extracted" });
          }
        })
        .catch((error) => {
          logger.error("[Content] Force extraction failed:", error);
          sendResponse({ success: false, error: error.message });
        });

      // Return true to indicate async response
      return true;
    }

    // Handle extraction request from background for active tab context
    if (message.type === "EXTRACT_CONTENT_FOR_CHAT") {
      logger.debug(
        "[Content] 📡 Extraction requested for chat from background"
      );

      autonomousModeManager
        .extractContent()
        .then((content) => {
          if (content) {
            logger.debug(
              "[Content] ✅ Chat extraction completed successfully, content length:",
              content?.context?.length || 0
            );
            sendResponse({ success: true, content });
          } else {
            logger.warn("[Content] ❌ Chat extraction returned no content");
            sendResponse({ success: false, error: "No content extracted" });
          }
        })
        .catch((error) => {
          logger.error("[Content] ❌ Chat extraction failed:", error);
          sendResponse({ success: false, error: error.message });
        });

      // Return true to indicate async response
      return true;
    }

    if (message.type === "SHOW_PAGE_ACTIVE_UI") {
      pageActivationIndicator.show({
        variant: message.variant,
        durationMs: message.durationMs,
        message: message.indicatorText,
      });
      sendResponse({ success: true });
      return false;
    }

    return false;
  });

  // Cleanup on page unload
  window.addEventListener("beforeunload", () => {
    serviceManager.cleanupAll();
    autonomousModeManager.cleanup();
    pageActivationIndicator.hide();
  });
}
