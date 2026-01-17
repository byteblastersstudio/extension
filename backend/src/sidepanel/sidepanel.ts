/**
 * Sidepanel Script
 *
 * Displays live extracted context from autonomous mode as user navigates.
 * Communicates with content script to get extraction updates.
 */

import { ExtractedContent } from '../features/autonomous-mode/types.js';
import { logger } from '../shared/utils/logger.js';

class SidepanelController {
    private currentTabId: number | null = null;
    private updateInterval: NodeJS.Timeout | null = null;

    constructor() {
        this.init();
    }

    private async init(): Promise<void> {
        logger.debug('[Sidepanel] Initializing...');

        // Set up UI event listeners
        this.setupEventListeners();

        // Load autonomous mode toggle state
        await this.loadToggleState();

        // Get current active tab
        await this.getCurrentTab();

        // Load initial context
        await this.loadContext();

        // Set up periodic refresh (every 2 seconds to catch changes)
        this.updateInterval = setInterval(() => {
            this.loadContext();
        }, 2000);

        // Listen for tab changes
        chrome.tabs.onActivated.addListener(async (activeInfo) => {
            logger.debug('[Sidepanel] Tab changed:', activeInfo.tabId);
            this.currentTabId = activeInfo.tabId;
            await this.loadContext();
        });

        // Listen for URL changes in current tab
        chrome.tabs.onUpdated.addListener(async (tabId, changeInfo, _tab) => {
            if (tabId === this.currentTabId && changeInfo.url) {
                logger.debug('[Sidepanel] URL changed in current tab');
                await this.loadContext();
            }
        });

        // Listen for storage changes (when toggle is changed from settings)
        chrome.storage.onChanged.addListener((changes, areaName) => {
            if (areaName === 'local' && changes.autonomousModeEnabled) {
                this.updateToggleState(changes.autonomousModeEnabled.newValue);
            }
        });

        logger.debug('[Sidepanel] Initialized successfully');
    }

    private setupEventListeners(): void {
        const refreshBtn = document.getElementById('refreshBtn') as HTMLButtonElement;
        const toggleCheckbox = document.getElementById('autonomousModeToggle') as HTMLInputElement;

        // Refresh button handler
        if (refreshBtn) {
            refreshBtn.addEventListener('click', async () => {
                refreshBtn.disabled = true;
                refreshBtn.textContent = 'Refreshing...';

                try {
                    await this.forceExtraction();
                    await this.loadContext();
                } catch (error) {
                    logger.error('[Sidepanel] Refresh error:', error);
                } finally {
                    refreshBtn.disabled = false;
                    refreshBtn.textContent = 'Refresh';
                }
            });
        }

        // Toggle switch handler
        if (toggleCheckbox) {
            toggleCheckbox.addEventListener('change', async (event) => {
                const isEnabled = (event.target as HTMLInputElement).checked;
                await this.toggleAutonomousMode(isEnabled);
            });
        }
    }

    private async loadToggleState(): Promise<void> {
        try {
            const { autonomousModeEnabled } = await chrome.storage.local.get('autonomousModeEnabled');
            this.updateToggleState(autonomousModeEnabled || false);
        } catch (error) {
            logger.error('[Sidepanel] Error loading toggle state:', error);
        }
    }

    private updateToggleState(isEnabled: boolean): void {
        const toggleCheckbox = document.getElementById('autonomousModeToggle') as HTMLInputElement;
        if (toggleCheckbox) {
            toggleCheckbox.checked = isEnabled;
        }
    }

    private async toggleAutonomousMode(isEnabled: boolean): Promise<void> {
        try {
            logger.debug('[Sidepanel] Toggling autonomous mode:', isEnabled);

            // Save to storage
            await chrome.storage.local.set({ autonomousModeEnabled: isEnabled });

            // Notify background script to update content scripts
            await chrome.runtime.sendMessage({
                type: 'TOGGLE_AUTONOMOUS_MODE',
                enabled: isEnabled
            });

            // Reload context
            await this.loadContext();

            logger.debug('[Sidepanel] Autonomous mode toggled successfully');
        } catch (error) {
            logger.error('[Sidepanel] Error toggling autonomous mode:', error);
        }
    }

    private async getCurrentTab(): Promise<void> {
        try {
            const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
            if (tab?.id) {
                this.currentTabId = tab.id;
                logger.debug('[Sidepanel] Current tab ID:', this.currentTabId);
            }
        } catch (error) {
            logger.error('[Sidepanel] Error getting current tab:', error);
        }
    }

    private async loadContext(): Promise<void> {
        try {
            // Check if autonomous mode is enabled
            const { autonomousModeEnabled } = await chrome.storage.local.get('autonomousModeEnabled');

            if (!autonomousModeEnabled) {
                this.showDisabledState();
                return;
            }

            // Get current page context from storage
            const { currentPageContext } = await chrome.storage.local.get('currentPageContext');

            if (!currentPageContext) {
                this.showEmptyState();
                return;
            }

            // Display the context
            this.displayContext(currentPageContext);

        } catch (error) {
            logger.error('[Sidepanel] Error loading context:', error);
            this.showErrorState(error as Error);
        }
    }

    private async forceExtraction(): Promise<void> {
        if (!this.currentTabId) {
            logger.warn('[Sidepanel] No current tab ID');
            return;
        }

        try {
            // Send message through background script to content script
            await chrome.runtime.sendMessage({
                type: 'FORCE_EXTRACT_CONTEXT',
                tabId: this.currentTabId
            });

            logger.debug('[Sidepanel] Forced extraction requested via background');
        } catch (error: any) {
            // Gracefully handle "Receiving end does not exist" error
            if (error?.message?.includes('Receiving end does not exist')) {
                logger.debug('[Sidepanel] Content script not available on this page (auto-extraction may be in progress)');
                // Don't show error to user - content script will auto-extract when ready
            } else {
                logger.error('[Sidepanel] Error forcing extraction:', error);
            }
        }
    }

    private displayContext(content: ExtractedContent): void {
        // Hide empty state, show content
        const emptyState = document.getElementById('emptyState');
        const contextDisplay = document.getElementById('contextDisplay');
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');

        if (emptyState) emptyState.style.display = 'none';
        if (contextDisplay) contextDisplay.style.display = 'block';

        // Update status
        if (statusIndicator) {
            statusIndicator.className = 'status-indicator active';
        }
        if (statusText) {
            statusText.textContent = 'Context extracted';
        }

        // Page Info
        this.setTextContent('pageTitle', content.title || 'Untitled');
        this.setTextContent('pageUrl', content.url);

        // Extraction Info
        this.setTextContent('extractorType', this.formatExtractorType(content.extractorType));

        const platformRow = document.getElementById('platformRow');
        if (content.platform) {
            this.setTextContent('platformName', content.platform);
            if (platformRow) platformRow.style.display = 'flex';
        } else {
            if (platformRow) platformRow.style.display = 'none';
        }

        this.setTextContent('timestamp', this.formatTimestamp(content.timestamp));

        // Quality Metrics
        const score = Math.round(content.quality.score);
        const scoreElement = document.getElementById('qualityScore');
        if (scoreElement) {
            scoreElement.textContent = `${score}/100`;
            scoreElement.className = 'quality-score ' + this.getScoreClass(score);
        }

        // Display individual metric components
        this.setTextContent('metricTextLength', content.quality.textLength);
        this.setTextContent('metricTextRatio', (content.quality.textToHtmlRatio * 100).toFixed(1) + '%');
        this.setTextContent('metricStructure', content.quality.hasGoodStructure ? '✓' : '✗');
        this.setTextContent('metricHeaders', content.quality.headerCount);

        // Get context (use new field or fall back to text for backward compatibility)
        const contextText = content.context || content.text || '';

        // LLM Output - Calculate what will be sent after truncation
        const MAX_TOKENS = 4000; // From ENV.AUTONOMOUS_MODE.MAX_CONTENT_SIZE
        const CHARS_PER_TOKEN = 4;
        const maxChars = MAX_TOKENS * CHARS_PER_TOKEN;

        const originalLength = contextText.length;
        const finalLength = Math.min(originalLength, maxChars);
        const truncated = originalLength > maxChars;
        const tokenCount = Math.ceil(finalLength / CHARS_PER_TOKEN);

        this.setTextContent('originalLength', `${originalLength.toLocaleString()} chars`);
        this.setTextContent('finalLength', `${finalLength.toLocaleString()} chars`);
        this.setTextContent('tokenCount', `~${tokenCount.toLocaleString()}`);

        // Show truncation warning if needed
        const truncatedRow = document.getElementById('truncatedRow');
        if (truncated) {
            const removedPercent = ((1 - finalLength / originalLength) * 100).toFixed(1);
            this.setTextContent('truncatedPercent', `${removedPercent}% removed`);
            if (truncatedRow) truncatedRow.style.display = 'flex';
        } else {
            if (truncatedRow) truncatedRow.style.display = 'none';
        }

        // Show FULL context preview (what LLM will actually see)
        const llmText = truncated ? contextText.substring(0, maxChars) : contextText;
        this.setTextContent('contentPreview', llmText);
    }

    private showEmptyState(): void {
        const emptyState = document.getElementById('emptyState');
        const contextDisplay = document.getElementById('contextDisplay');
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');

        if (emptyState) {
            emptyState.style.display = 'block';
            emptyState.innerHTML = `
                <div class="empty-state-icon">📄</div>
                <div class="empty-state-text">No context extracted yet</div>
                <div class="empty-state-subtext">Navigate to a page to see extracted content</div>
            `;
        }
        if (contextDisplay) contextDisplay.style.display = 'none';
        if (statusIndicator) statusIndicator.className = 'status-indicator inactive';
        if (statusText) statusText.textContent = 'No context available';
    }

    private showDisabledState(): void {
        const emptyState = document.getElementById('emptyState');
        const contextDisplay = document.getElementById('contextDisplay');
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');

        if (emptyState) {
            emptyState.style.display = 'block';
            emptyState.innerHTML = `
                <div class="empty-state-icon">⚠️</div>
                <div class="empty-state-text">Autonomous Mode is disabled</div>
                <div class="empty-state-subtext">Enable it in Settings to see extracted context</div>
            `;
        }
        if (contextDisplay) contextDisplay.style.display = 'none';
        if (statusIndicator) statusIndicator.className = 'status-indicator inactive';
        if (statusText) statusText.textContent = 'Autonomous mode disabled';
    }

    private showErrorState(error: Error): void {
        const emptyState = document.getElementById('emptyState');
        const contextDisplay = document.getElementById('contextDisplay');
        const statusIndicator = document.getElementById('statusIndicator');
        const statusText = document.getElementById('statusText');

        if (emptyState) {
            emptyState.style.display = 'block';
            emptyState.innerHTML = `
                <div class="empty-state-icon">❌</div>
                <div class="empty-state-text">Error loading context</div>
                <div class="empty-state-subtext">${error.message}</div>
            `;
        }
        if (contextDisplay) contextDisplay.style.display = 'none';
        if (statusIndicator) statusIndicator.className = 'status-indicator inactive';
        if (statusText) statusText.textContent = 'Error';
    }

    private setTextContent(elementId: string, text: string | number): void {
        const element = document.getElementById(elementId);
        if (element) {
            element.textContent = String(text);
        }
    }

    private formatExtractorType(type: ExtractedContent['extractorType']): string {
        switch (type) {
            case 'platform-specific':
                return 'Platform-Specific';
            case 'generic-advanced':
                return 'Generic (Advanced)';
            case 'generic-simple':
                return 'Generic (Simple)';
            default:
                return type;
        }
    }

    private formatTimestamp(timestamp: number): string {
        const date = new Date(timestamp);
        const now = Date.now();
        const diff = now - timestamp;

        // If less than 1 minute
        if (diff < 60000) {
            return 'Just now';
        }

        // If less than 1 hour
        if (diff < 3600000) {
            const mins = Math.floor(diff / 60000);
            return `${mins} min${mins > 1 ? 's' : ''} ago`;
        }

        // If less than 24 hours
        if (diff < 86400000) {
            const hours = Math.floor(diff / 3600000);
            return `${hours} hour${hours > 1 ? 's' : ''} ago`;
        }

        // Otherwise show date/time
        return date.toLocaleString();
    }

    private getScoreClass(score: number): string {
        if (score >= 70) return 'high';
        if (score >= 40) return 'medium';
        return 'low';
    }

    public cleanup(): void {
        if (this.updateInterval) {
            clearInterval(this.updateInterval);
        }
    }
}

// Initialize sidepanel controller when DOM is ready
if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', () => {
        new SidepanelController();
    });
} else {
    new SidepanelController();
}
