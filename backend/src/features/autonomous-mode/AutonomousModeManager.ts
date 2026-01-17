/**
 * Autonomous Mode Manager
 *
 * Main controller for autonomous mode feature.
 * Handles URL/tab monitoring, extraction triggering, and state management.
 */

import { ExtractedContent, AutonomousModeSettings, AutonomousEventType, StorageKeys } from './types.js';
import { URLStrategyRegistry } from './URLStrategyRegistry.js';
import { ContextManager } from './ContextManager.js';
import { logger } from '../../shared/utils/logger.js';

export class AutonomousModeManager {
    private registry: URLStrategyRegistry;
    private currentUrl: string = '';
    private isEnabled: boolean = false;
    private isExtracting: boolean = false;
    private urlObserver?: MutationObserver;
    private domObserver?: MutationObserver;
    private domChangeTimeout?: number;
    private lastDOMChangeTime: number = 0;

    constructor() {
        this.registry = new URLStrategyRegistry();
        logger.debug('[AutonomousModeManager] Initialized');
    }

    /**
     * Initialize autonomous mode
     */
    async initialize(): Promise<void> {
        logger.debug('[AutonomousModeManager] Initializing...');

        // Load settings from storage
        await this.loadSettings();

        // Setup URL monitoring
        this.setupURLMonitoring();

        // Setup storage listener for settings changes
        this.setupStorageListener();

        // Setup DOM monitoring for content changes
        this.setupDOMMonitoring();

        // If enabled, trigger initial extraction
        if (this.isEnabled) {
            await this.handleURLChange(window.location.href);
        }

        logger.debug('[AutonomousModeManager] Initialization complete', {
            enabled: this.isEnabled,
            url: window.location.href,
        });
    }

    /**
     * Setup DOM monitoring to detect content changes and re-extract
     */
    private setupDOMMonitoring(): void {
        // Debounced re-extraction on DOM changes
        const handleDOMChange = () => {
            const now = Date.now();

            // Debounce: only trigger if 2 seconds have passed since last change
            if (now - this.lastDOMChangeTime < 2000) {
                return;
            }

            this.lastDOMChangeTime = now;

            // Clear existing timeout
            if (this.domChangeTimeout) {
                clearTimeout(this.domChangeTimeout);
            }

            // Wait 3 seconds after last DOM change before re-extracting
            this.domChangeTimeout = window.setTimeout(async () => {
                if (!this.isEnabled) return;

                logger.debug('[AutonomousModeManager] Significant DOM changes detected, re-extracting content');

                // Invalidate cache for current URL
                await ContextManager.clearCacheForUrl(this.currentUrl);

                // Re-extract content
                await this.extractContent();
            }, 3000);
        };

        // Monitor DOM changes
        this.domObserver = new MutationObserver((mutations) => {
            // Only react to significant changes (added/removed nodes, not just attributes)
            const significantChange = mutations.some(mutation =>
                mutation.type === 'childList' &&
                (mutation.addedNodes.length > 0 || mutation.removedNodes.length > 0)
            );

            if (significantChange) {
                handleDOMChange();
            }
        });

        this.domObserver.observe(document.body, {
            subtree: true,
            childList: true,
            // Don't watch attributes - too noisy
            attributes: false,
        });

        logger.debug('[AutonomousModeManager] DOM monitoring enabled');
    }

    /**
     * Load autonomous mode settings from storage
     */
    private async loadSettings(): Promise<void> {
        try {
            const result = await chrome.storage.local.get(StorageKeys.AUTONOMOUS_MODE_ENABLED);
            this.isEnabled = result[StorageKeys.AUTONOMOUS_MODE_ENABLED] || false;

            logger.debug('[AutonomousModeManager] Settings loaded:', {
                enabled: this.isEnabled,
            });
        } catch (error) {
            logger.error('[AutonomousModeManager] Error loading settings:', error);
        }
    }

    /**
     * Setup URL monitoring for SPA navigation
     */
    private setupURLMonitoring(): void {
        this.currentUrl = window.location.href;

        // Monitor URL changes via history API
        const originalPushState = history.pushState;
        const originalReplaceState = history.replaceState;

        history.pushState = (...args: any[]) => {
            originalPushState.apply(history, args);
            this.handleURLChange(window.location.href);
        };

        history.replaceState = (...args: any[]) => {
            originalReplaceState.apply(history, args);
            this.handleURLChange(window.location.href);
        };

        // Monitor popstate (back/forward navigation)
        window.addEventListener('popstate', () => {
            this.handleURLChange(window.location.href);
        });

        // Monitor URL changes via DOM (for edge cases)
        this.urlObserver = new MutationObserver(() => {
            const newUrl = window.location.href;
            if (newUrl !== this.currentUrl) {
                this.handleURLChange(newUrl);
            }
        });

        this.urlObserver.observe(document, {
            subtree: true,
            childList: true,
        });

        logger.debug('[AutonomousModeManager] URL monitoring enabled');
    }

    /**
     * Setup storage listener for settings changes
     */
    private setupStorageListener(): void {
        chrome.storage.onChanged.addListener((changes, area) => {
            if (area !== 'local') return;

            if (changes[StorageKeys.AUTONOMOUS_MODE_ENABLED]) {
                const newValue = changes[StorageKeys.AUTONOMOUS_MODE_ENABLED].newValue;
                logger.debug(`[AutonomousModeManager] Autonomous mode ${newValue ? 'enabled' : 'disabled'}`);

                this.isEnabled = newValue;

                // If just enabled, trigger extraction for current URL
                if (newValue) {
                    this.handleURLChange(window.location.href);
                }
            }
        });
    }

    /**
     * Handle URL change event
     */
    private async handleURLChange(newUrl: string): Promise<void> {
        // Skip if URL hasn't changed
        if (newUrl === this.currentUrl) {
            return;
        }

        const oldUrl = this.currentUrl;
        this.currentUrl = newUrl;

        logger.debug('[AutonomousModeManager] URL changed', {
            from: oldUrl,
            to: newUrl,
        });

        // Only extract if autonomous mode is enabled
        if (!this.isEnabled) {
            logger.debug('[AutonomousModeManager] Autonomous mode disabled, skipping extraction');
            return;
        }

        // Emit URL changed event
        this.emitEvent(AutonomousEventType.URL_CHANGED, { oldUrl, newUrl });

        // Wait for page to be ready
        await this.waitForPageReady();

        // Trigger extraction
        await this.extractContent();
    }

    /**
     * Wait for page to be ready for extraction
     */
    private async waitForPageReady(): Promise<void> {
        return new Promise((resolve) => {
            if (document.readyState === 'complete') {
                resolve();
                return;
            }

            const onReady = () => {
                window.removeEventListener('load', onReady);
                // Additional delay to ensure dynamic content loads
                setTimeout(resolve, 1000);
            };

            window.addEventListener('load', onReady);

            // Timeout fallback
            setTimeout(resolve, 5000);
        });
    }

    /**
     * Extract content from current page
     */
    async extractContent(): Promise<ExtractedContent | null> {
        if (this.isExtracting) {
            logger.debug('[AutonomousModeManager] Extraction already in progress, skipping');
            return null;
        }

        this.isExtracting = true;

        try {
            logger.debug('[AutonomousModeManager] Starting content extraction');
            this.emitEvent(AutonomousEventType.EXTRACTION_STARTED, { url: this.currentUrl });

            // Check cache first
            const cached = await ContextManager.getCachedContext(this.currentUrl);
            if (cached) {
                logger.debug('[AutonomousModeManager] Using cached content');
                await ContextManager.storeCurrentPageContext(cached);
                this.emitEvent(AutonomousEventType.EXTRACTION_COMPLETED, { content: cached, fromCache: true });
                return cached;
            }

            // Get appropriate extractor
            const extractor = this.registry.getExtractor(this.currentUrl);

            if (!extractor) {
                logger.warn('[AutonomousModeManager] No extractor found for URL');
                this.emitEvent(AutonomousEventType.EXTRACTION_FAILED, { reason: 'No extractor found' });
                return null;
            }

            // Extract content
            const content = await extractor.extract();

            // Store in context manager
            await ContextManager.storeCurrentPageContext(content);

            // Cache the content
            await ContextManager.cacheContext(this.currentUrl, content);
            this.emitEvent(AutonomousEventType.CONTEXT_CACHED, { url: this.currentUrl });

            this.emitEvent(AutonomousEventType.EXTRACTION_COMPLETED, { content, fromCache: false });

            logger.debug('[AutonomousModeManager] Extraction complete', {
                url: content.url,
                textLength: content.text.length,
                quality: content.quality.score,
            });

            return content;
        } catch (error) {
            logger.error('[AutonomousModeManager] Error during extraction:', error);
            this.emitEvent(AutonomousEventType.EXTRACTION_FAILED, { error });
            return null;
        } finally {
            this.isExtracting = false;
        }
    }

    /**
     * Get current page context (for use when sending message)
     */
    async getCurrentContext(): Promise<ExtractedContent | null> {
        return await ContextManager.getCurrentPageContext();
    }

    /**
     * Check if context should be sent for current chat
     */
    async shouldSendContext(chatId: string): Promise<boolean> {
        if (!this.isEnabled) {
            return false;
        }

        return await ContextManager.shouldSendContext(this.currentUrl, chatId);
    }

    /**
     * Mark context as sent
     */
    async markContextAsSent(chatId: string, content: ExtractedContent): Promise<void> {
        const hash = ContextManager.hashContent(content.text);
        await ContextManager.markContextAsSent(this.currentUrl, chatId, hash);
        this.emitEvent(AutonomousEventType.CONTEXT_SENT, { url: this.currentUrl, chatId });
    }

    /**
     * Enable autonomous mode
     */
    async enable(): Promise<void> {
        this.isEnabled = true;
        await chrome.storage.local.set({
            [StorageKeys.AUTONOMOUS_MODE_ENABLED]: true,
        });

        logger.debug('[AutonomousModeManager] Autonomous mode enabled');

        // Trigger extraction for current page
        await this.handleURLChange(window.location.href);
    }

    /**
     * Disable autonomous mode
     */
    async disable(): Promise<void> {
        this.isEnabled = false;
        await chrome.storage.local.set({
            [StorageKeys.AUTONOMOUS_MODE_ENABLED]: false,
        });

        logger.debug('[AutonomousModeManager] Autonomous mode disabled');
    }

    /**
     * Check if autonomous mode is enabled
     */
    isAutonomousModeEnabled(): boolean {
        return this.isEnabled;
    }

    /**
     * Emit autonomous mode event
     */
    private emitEvent(type: AutonomousEventType, data?: any): void {
        const event = {
            type,
            data,
            timestamp: Date.now(),
        };

        logger.debug('[AutonomousModeManager] Event:', event);

        // Could dispatch custom DOM events here for frontend to listen to
        window.dispatchEvent(new CustomEvent(type, { detail: event }));
    }

    /**
     * Cleanup resources
     */
    cleanup(): void {
        this.urlObserver?.disconnect();
        this.domObserver?.disconnect();
        if (this.domChangeTimeout) {
            clearTimeout(this.domChangeTimeout);
        }
        logger.debug('[AutonomousModeManager] Cleaned up resources');
    }
}

export default AutonomousModeManager;
