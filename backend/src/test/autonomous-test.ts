/**
 * Autonomous Mode Test Bridge
 *
 * Connects the test HTML page to the backend autonomous mode functionality.
 * Provides API for testing extraction without chat integration.
 */

import { AutonomousModeManager } from '../features/autonomous-mode/index.js';
import { ContextManager } from '../features/autonomous-mode/ContextManager.js';
import { logger } from '../shared/utils/logger.js';

// Initialize autonomous mode manager for testing
let autonomousModeManager: AutonomousModeManager | null = null;

// Initialize on page load
async function initializeTestEnvironment() {
    logger.debug('[Test Bridge] Initializing test environment...');

    try {
        autonomousModeManager = new AutonomousModeManager();
        await autonomousModeManager.initialize();

        // Make available globally for test page
        (window as any).__autonomousModeManager = autonomousModeManager;
        (window as any).__contextManager = ContextManager;

        logger.debug('[Test Bridge] Test environment initialized successfully');

        // Post message to test page
        window.postMessage({
            type: 'TEST_BRIDGE_READY',
            data: { ready: true }
        }, '*');

        return true;
    } catch (error) {
        logger.error('[Test Bridge] Initialization failed:', error);
        return false;
    }
}

// API for test page
const TestAPI = {
    /**
     * Check if autonomous mode is enabled
     */
    async isEnabled(): Promise<boolean> {
        try {
            const result = await chrome.storage.local.get('autonomousModeEnabled');
            return result.autonomousModeEnabled || false;
        } catch (error) {
            logger.error('[Test API] Error checking enabled state:', error);
            return false;
        }
    },

    /**
     * Toggle autonomous mode
     */
    async toggleMode(): Promise<boolean> {
        try {
            const currentState = await this.isEnabled();
            const newState = !currentState;

            await chrome.storage.local.set({ autonomousModeEnabled: newState });
            logger.debug(`[Test API] Autonomous mode ${newState ? 'enabled' : 'disabled'}`);

            return newState;
        } catch (error) {
            logger.error('[Test API] Error toggling mode:', error);
            throw error;
        }
    },

    /**
     * Extract content from current page
     */
    async extractContent(): Promise<any> {
        if (!autonomousModeManager) {
            throw new Error('Autonomous mode manager not initialized');
        }

        logger.debug('[Test API] Extracting content...');
        const content = await autonomousModeManager.extractContent();

        if (content) {
            logger.debug('[Test API] Extraction successful:', {
                url: content.url,
                textLength: content.text.length,
                qualityScore: content.quality.score
            });
        } else {
            logger.warn('[Test API] Extraction returned null');
        }

        return content;
    },

    /**
     * Get current page context
     */
    async getCurrentContext(): Promise<any> {
        if (!autonomousModeManager) {
            throw new Error('Autonomous mode manager not initialized');
        }

        return await autonomousModeManager.getCurrentContext();
    },

    /**
     * Clear cache
     */
    async clearCache(): Promise<void> {
        await ContextManager.clearAllCache();
        await chrome.storage.local.remove(['currentPageContext', 'lastContextState']);
        logger.debug('[Test API] Cache cleared');
    },

    /**
     * Get cache statistics
     */
    async getCacheStats(): Promise<any> {
        return await ContextManager.getCacheStats();
    },

    /**
     * Get cache contents
     */
    async getCacheContents(): Promise<any> {
        const result = await chrome.storage.local.get(['contextCache', 'currentPageContext', 'lastContextState']);
        return {
            cache: result.contextCache,
            currentContext: result.currentPageContext,
            lastState: result.lastContextState
        };
    },

    /**
     * Force enable autonomous mode
     */
    async enableMode(): Promise<void> {
        await chrome.storage.local.set({ autonomousModeEnabled: true });
        if (autonomousModeManager) {
            await autonomousModeManager.enable();
        }
        logger.debug('[Test API] Autonomous mode force enabled');
    },

    /**
     * Force disable autonomous mode
     */
    async disableMode(): Promise<void> {
        await chrome.storage.local.set({ autonomousModeEnabled: false });
        if (autonomousModeManager) {
            await autonomousModeManager.disable();
        }
        logger.debug('[Test API] Autonomous mode force disabled');
    }
};

// Message handler for test page
window.addEventListener('message', async (event) => {
    // Only accept messages from same origin
    if (event.source !== window) {
        return;
    }

    const { type, requestId, method, args } = event.data;

    if (type !== 'TEST_API_CALL') {
        return;
    }

    logger.debug('[Test Bridge] Received API call:', method);

    try {
        // Call the appropriate method
        const result = await (TestAPI as any)[method](...(args || []));

        // Send response
        window.postMessage({
            type: 'TEST_API_RESPONSE',
            requestId,
            success: true,
            data: result
        }, '*');
    } catch (error: any) {
        logger.error('[Test Bridge] API call failed:', error);

        // Send error response
        window.postMessage({
            type: 'TEST_API_RESPONSE',
            requestId,
            success: false,
            error: error.message
        }, '*');
    }
});

// Initialize when content script loads
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initializeTestEnvironment);
} else {
    initializeTestEnvironment();
}

logger.debug('[Test Bridge] Bridge script loaded');
