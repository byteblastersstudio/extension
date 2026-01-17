import { ServiceAdapter } from './types.js';
import { logger } from '../../shared/utils/logger.js';
import type { ExtractedContent, QualityMetrics } from '../../features/autonomous-mode/types.js';

export class PagerDutyService implements ServiceAdapter {
    readonly name = 'PagerDuty';
    private observer?: MutationObserver;
    private urlObserver?: MutationObserver;
    private lastUrl: string = '';

    isServiceSite(): boolean {
        return window.location.hostname.includes('pagerduty.com');
    }

    isSpecificPage(): boolean {
        // Check if URL matches incident detail page pattern
        // Pattern: /incidents/{incident_id} where incident_id is alphanumeric
        const url = window.location.pathname;
        const incidentDetailPattern = /^\/incidents\/[A-Z0-9]+$/i;
        return incidentDetailPattern.test(url);
    }

    initialize(): void {
        logger.debug('Initializing PagerDuty service');

        if (!this.isServiceSite()) {
            return;
        }

        // Attempt immediate extraction
        if (!this.extractData()) {
            this.setupObserver();
        }

        // Setup button injection if on incident page
        if (this.isSpecificPage()) {
            this.setupButtonInjection();
        }

        // Setup URL monitoring for SPA navigation
        this.setupUrlMonitoring();

        // Setup navigation listeners
        this.setupNavigationListeners();
    }

    extractData(): boolean {
        try {
            const scriptTag = document.querySelector('script#_PD_BOOTSTRAP_DATA_');
            if (!scriptTag) {
                logger.debug("Script tag with id '_PD_BOOTSTRAP_DATA_' not found. Will try again later.");
                return false;
            }

            const data = JSON.parse(scriptTag.textContent || '{}');
            const orgName = data.account?.subdomain;

            if (orgName) {
                logger.debug('Captured PagerDuty org name:', orgName);

                // Store org name
                chrome.storage.local.set({
                    orgName,
                    pagerdutyLastUpdated: Date.now()
                });

                // Extract authentication tokens
                this.extractTokens(data, orgName);

                // Fetch user data
                this.fetchUserData(orgName);

                return true;
            }
        } catch (error) {
            logger.error('Error extracting PagerDuty data:', error);
        }
        return false;
    }

    injectUI(): void {
        if (this.isSpecificPage()) {
            this.injectButton();
        }
    }

    private extractIncidentIdFromUrl(): string | null {
        const pathname = window.location.pathname;
        const match = pathname.match(/^\/incidents\/([A-Z0-9]+)$/i);
        return match ? match[1] : null;
    }

    private setupButtonInjection(): void {
        logger.debug('[PagerDuty] Setting up button injection');

        // Try immediate injection
        setTimeout(() => this.injectButton(), 1000);

        // Setup observer for dynamic content
        this.observer = new MutationObserver(() => {
            if (this.isSpecificPage() && !document.querySelector('#duneswork-pagerduty-help-button')) {
                this.injectButton();
            }
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    private injectButton(retryCount: number = 0): void {
        logger.debug(`[PagerDuty Button] Attempting to inject button (retry: ${retryCount})`);

        if (document.querySelector('#duneswork-pagerduty-help-button')) {
            logger.debug('[PagerDuty Button] Button already exists, skipping injection');
            return;
        }

        // Find the incident title element
        const titleElement = document.querySelector('h1.IncidentTitle_incidentTitle__iOvwG') as HTMLElement;

        if (titleElement) {
            logger.debug('[PagerDuty Button] Found title element:', titleElement.textContent);

            const button = this.createInlineButton();

            // Ensure parent has proper alignment
            const parent = titleElement.parentElement;
            if (parent) {
                parent.style.display = 'flex';
                parent.style.alignItems = 'center';
                parent.style.gap = '8px';
                parent.style.flexWrap = 'wrap';

                // Insert button after the title
                titleElement.after(button);
            }

            logger.debug('[PagerDuty Button] ✓ Button injected successfully');
            return;
        } else {
            logger.debug('[PagerDuty Button] Title element not found');
        }

        // Retry if not found
        if (retryCount < 10) {
            logger.debug(`[PagerDuty Button] Retrying in 500ms (attempt ${retryCount + 1}/10)`);
            setTimeout(() => this.injectButton(retryCount + 1), 500);
        }
    }

    private createInlineButton(): HTMLElement {
        if (!chrome.runtime?.id) {
            logger.debug('[PagerDuty Button] Extension context invalid, cannot create button');
            return document.createElement('span');
        }

        // Create container for button and tooltip
        const container = document.createElement('span');
        container.style.cssText = `
            display: inline-flex;
            align-items: center;
            position: relative;
            flex-shrink: 0;
        `;

        const button = document.createElement('button');
        button.id = 'duneswork-pagerduty-help-button';
        button.style.cssText = `
            display: flex;
            align-items: center;
            justify-content: center;
            width: 20px;
            height: 20px;
            padding: 0;
            margin: 0;
            background: linear-gradient(135deg, #6B46C1 0%, #9333EA 100%);
            color: white;
            border: none;
            border-radius: 50%;
            cursor: pointer;
            box-shadow: 0 2px 6px rgba(107, 70, 193, 0.3);
            transition: transform 0.2s ease, box-shadow 0.2s ease;
            position: relative;
            outline: none;
            flex-shrink: 0;
        `;

        button.setAttribute('type', 'button');

        const icon = document.createElement('img');
        icon.src = chrome.runtime.getURL('icons/logo.png');
        icon.style.cssText = `
            width: 12px;
            height: 12px;
            display: block;
            pointer-events: none;
        `;
        button.appendChild(icon);

        // Create tooltip
        const tooltip = document.createElement('div');
        tooltip.style.cssText = `
            position: absolute;
            bottom: calc(100% + 8px);
            left: 50%;
            transform: translateX(-50%);
            background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
            color: white;
            padding: 8px 12px;
            border-radius: 8px;
            font-size: 12px;
            font-weight: 500;
            white-space: nowrap;
            opacity: 0;
            visibility: hidden;
            transition: all 0.2s ease;
            pointer-events: none;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.3);
            z-index: 10000;
            border: 1px solid rgba(147, 51, 234, 0.3);
        `;
        tooltip.textContent = '✨ Need help? Let Duneswork AI analyze this incident!';

        const arrow = document.createElement('div');
        arrow.style.cssText = `
            position: absolute;
            top: 100%;
            left: 50%;
            transform: translateX(-50%);
            width: 0;
            height: 0;
            border-left: 6px solid transparent;
            border-right: 6px solid transparent;
            border-top: 6px solid #1a1a2e;
        `;
        tooltip.appendChild(arrow);

        container.appendChild(button);
        container.appendChild(tooltip);

        // Hover effects
        button.addEventListener('mouseenter', () => {
            button.style.transform = 'scale(1.15)';
            button.style.boxShadow = '0 4px 12px rgba(107, 70, 193, 0.5)';
            tooltip.style.opacity = '1';
            tooltip.style.visibility = 'visible';
            tooltip.style.bottom = 'calc(100% + 10px)';
        });

        button.addEventListener('mouseleave', () => {
            button.style.transform = 'scale(1)';
            button.style.boxShadow = '0 2px 6px rgba(107, 70, 193, 0.3)';
            tooltip.style.opacity = '0';
            tooltip.style.visibility = 'hidden';
            tooltip.style.bottom = 'calc(100% + 8px)';
        });

        button.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            button.style.transform = 'scale(1)';
            button.style.boxShadow = '0 2px 6px rgba(107, 70, 193, 0.3)';
            tooltip.style.opacity = '0';
            tooltip.style.visibility = 'hidden';

            await this.handleButtonClick();
        });

        button.addEventListener('mousedown', (e) => {
            e.preventDefault();
        });

        return container;
    }

    private async handleButtonClick(): Promise<void> {
        logger.debug('[PagerDuty] Help button clicked');

        if (!chrome.runtime?.id) {
            logger.error('[PagerDuty] Extension context is invalid');
            alert('Extension error: Please reload the page and try again');
            return;
        }

        try {
            const incidentId = this.extractIncidentIdFromUrl();
            if (!incidentId) {
                alert('Could not extract incident ID from URL');
                return;
            }

            logger.debug('[PagerDuty] Extracted incident ID:', incidentId);

            // Fetch incident details via background script
            const incidentData = await this.fetchIncidentDetails(incidentId);
            logger.debug('[PagerDuty] Fetched incident data:', incidentData);

            if (!incidentData) {
                alert('Failed to fetch incident details');
                return;
            }

            // Format context for LLM
            const { prompt, context } = this.formatIncidentContext(incidentData);
            logger.debug('[PagerDuty] Generated prompt:', prompt);
            logger.debug('[PagerDuty] Context:', context);

            // Create new chat
            logger.debug('[PagerDuty] Creating new chat...');
            chrome.runtime.sendMessage({
                type: 'chat_create'
            }, async (chatResponse) => {
                if (chrome.runtime.lastError) {
                    logger.error('[PagerDuty] Error creating chat:', chrome.runtime.lastError);
                    alert('Failed to create chat: ' + chrome.runtime.lastError.message);
                    return;
                }

                if (chatResponse && chatResponse.success && chatResponse.data?.chat_id) {
                    const newChatId = chatResponse.data.chat_id;
                    logger.debug('[PagerDuty] ✓ New chat created:', newChatId);

                    // Store chat ID, prompt, and context for frontend to pick up
                    await new Promise<void>((resolve, reject) => {
                        chrome.storage.local.set({
                            chatId: newChatId,
                            pagerdutyAutoSendPrompt: prompt,
                            pagerdutyIncidentContext: context
                        }, () => {
                            if (chrome.runtime.lastError) {
                                reject(chrome.runtime.lastError);
                            } else {
                                logger.debug('[PagerDuty] ✓ Chat data stored successfully');
                                resolve();
                            }
                        });
                    });

                    // Open side panel
                    logger.debug('[PagerDuty] 🚀 Requesting side panel open with user gesture...');
                    chrome.runtime.sendMessage({
                        type: 'openPagerDutyHelpWithGesture',
                        chatId: newChatId
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            logger.error('[PagerDuty] ❌ Error opening panel:', chrome.runtime.lastError);
                            alert('Chat created! Please click the Duneswork AI extension icon to open the help panel.');
                        } else if (response && response.success) {
                            logger.debug('[PagerDuty] ✓ Side panel opened successfully!');
                        } else {
                            logger.warn('[PagerDuty] ⚠️ Could not auto-open panel:', response?.error);
                            alert('Chat created! Please click the Duneswork AI extension icon to view your help.');
                        }
                    });
                } else {
                    logger.error('[PagerDuty] ❌ Failed to create chat:', chatResponse?.error);
                    alert('Failed to create chat: ' + (chatResponse?.error || 'Unknown error'));
                }
            });
        } catch (error) {
            logger.error('[PagerDuty] Error in button click handler:', error);
            alert('An error occurred. Please try again.');
        }
    }

    private async fetchIncidentDetails(incidentId: string): Promise<any> {
        return new Promise((resolve) => {
            chrome.runtime.sendMessage({
                action: 'get_incident',
                incidentId: incidentId
            }, (response) => {
                if (chrome.runtime.lastError) {
                    logger.error('[PagerDuty] Error fetching incident details:', chrome.runtime.lastError);
                    resolve(null);
                } else if (response && response.success) {
                    resolve(response.data.incident);
                } else {
                    logger.error('[PagerDuty] Failed to fetch incident details:', response?.error);
                    resolve(null);
                }
            });
        });
    }

    private formatIncidentContext(incidentData: any): { prompt: string; context: any } {
        const incidentNumber = incidentData.incidentNumber || 'Unknown';
        const title = incidentData.title || incidentData.summary || 'No title';
        const urgency = incidentData.urgency || 'unknown';

        // Add special prefix §§HIDDEN§§ to hide this prompt from user in chat UI
        const prompt = `§§HIDDEN§§I need help with PagerDuty Incident #${incidentNumber}: "${title}" (${urgency} urgency). Please analyze this incident and provide:

1. Root Cause Analysis (RCA) - What might be causing this incident?
2. Potential Solutions - Step-by-step troubleshooting or resolution steps
3. Similar Issues - Have there been similar incidents in the past?
4. Prevention - How can we prevent this in the future?

Please review the incident details below and provide comprehensive assistance.`;

        const context: any = {
            incident_details: {
                incident_id: incidentData.id || 'N/A',
                incident_number: incidentData.incidentNumber || 'N/A',
                title: incidentData.title || 'No title',
                summary: incidentData.summary || 'No summary',
                description: incidentData.description || 'No description',
                status: incidentData.status || 'Unknown',
                urgency: incidentData.urgency || 'Not set',
                service: incidentData.service?.name || 'Unknown service',
                assigned_to: incidentData.assignedTo || 'Unassigned',
                created_at: incidentData.createdAt || 'Unknown',
                updated_at: incidentData.updatedAt || 'Unknown',
                html_url: incidentData.htmlUrl || ''
            }
        };

        if (incidentData.priority?.name) {
            context.incident_details.priority = incidentData.priority.name;
        }

        if (incidentData.teams && incidentData.teams.length > 0) {
            context.incident_details.teams = incidentData.teams;
        }

        if (incidentData.escalationPolicy?.summary) {
            context.incident_details.escalation_policy = incidentData.escalationPolicy.summary;
        }

        if (incidentData.acknowledgements && incidentData.acknowledgements.length > 0) {
            context.incident_details.acknowledged_by = incidentData.acknowledgements;
        }

        return { prompt, context };
    }

    private removeButton(): void {
        const oldButton = document.querySelector('#duneswork-pagerduty-help-button');
        if (oldButton) {
            oldButton.closest('span')?.remove();
            logger.debug('[PagerDuty] Button removed');
        }
    }

    private setupUrlMonitoring(): void {
        this.lastUrl = location.href;

        this.urlObserver = new MutationObserver(() => {
            const currentUrl = location.href;
            if (currentUrl !== this.lastUrl) {
                this.lastUrl = currentUrl;
                logger.debug('[PagerDuty] URL changed to', currentUrl);

                this.removeButton();

                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }
        });

        this.urlObserver.observe(document, { subtree: true, childList: true });

        const originalPushState = history.pushState;
        const originalReplaceState = history.replaceState;

        history.pushState = (...args: any[]) => {
            originalPushState.apply(history, args);
            logger.debug('[PagerDuty] pushState detected');

            setTimeout(() => {
                this.removeButton();
                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }, 500);
        };

        history.replaceState = (...args: any[]) => {
            originalReplaceState.apply(history, args);
            logger.debug('[PagerDuty] replaceState detected');

            setTimeout(() => {
                this.removeButton();
                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }, 500);
        };

        window.addEventListener('popstate', () => {
            logger.debug('[PagerDuty] popstate detected');

            setTimeout(() => {
                this.removeButton();
                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }, 500);
        });
    }

    private extractTokens(bootstrapData: any, orgName: string): void {
        try {
            logger.debug('Extracting PagerDuty authentication tokens...');

            const tokenData: any = {
                timestamp: Date.now(),
                orgName: orgName,
                hostname: window.location.hostname,
                pathname: window.location.pathname
            };

            if (bootstrapData.current_user?.api_key) {
                tokenData.apiKey = bootstrapData.current_user.api_key;
                logger.debug('Extracted PagerDuty API key');
            }

            if (bootstrapData.auth_token) {
                tokenData.authToken = bootstrapData.auth_token;
                logger.debug('Extracted PagerDuty auth token');
            }

            const csrfToken = document.querySelector('meta[name="csrf-token"]')?.getAttribute('content');
            if (csrfToken) {
                tokenData.csrfToken = csrfToken;
                logger.debug('Extracted PagerDuty CSRF token');
            }

            if (bootstrapData.current_user) {
                tokenData.currentUser = {
                    id: bootstrapData.current_user.id,
                    name: bootstrapData.current_user.name,
                    email: bootstrapData.current_user.email,
                    role: bootstrapData.current_user.role
                };
                logger.debug('Extracted PagerDuty user session');
            }

            const cookies = document.cookie.split(';');
            cookies.forEach(cookie => {
                const [name, value] = cookie.trim().split('=');
                if (name.includes('session') || name.includes('token') || name.includes('auth')) {
                    tokenData.cookies = tokenData.cookies || {};
                    tokenData.cookies[name] = value;
                }
            });

            chrome.storage.local.set({
                pagerdutyTokens: tokenData,
                pagerdutyTokensLastUpdated: Date.now()
            }, () => {
                logger.debug('PagerDuty authentication tokens stored');
            });

        } catch (error) {
            logger.error('Error extracting PagerDuty tokens:', error);
        }
    }

    private fetchUserData(orgName: string): void {
        fetch(`https://${orgName}.pagerduty.com/api/v1/users/me`, { credentials: "include" })
            .then((response) => response.json())
            .then((userData) => {
                if (userData.user?.id) {
                    chrome.storage.local.set({
                        userData,
                        pagerdutyUserLastUpdated: Date.now()
                    });
                    logger.debug('User data stored:', userData);
                }
            })
            .catch((error) => logger.error('Error fetching PagerDuty user data:', error));
    }

    private setupObserver(): void {
        logger.debug('Setting up observer for PagerDuty site');

        this.observer = new MutationObserver(() => {
            if (this.extractData()) {
                logger.debug('Successfully extracted data from PagerDuty');
                this.observer?.disconnect();
            }
        });

        this.observer.observe(document, {
            childList: true,
            subtree: true
        });

        this.setupSimpleRefresh();
    }

    private setupSimpleRefresh(): void {
        window.addEventListener('load', () => {
            logger.debug('PagerDuty extraction triggered by: page-load');
            this.extractData();
        });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                logger.debug('PagerDuty extraction triggered by: dom-ready');
                this.extractData();
            });
        }
    }

    private setupNavigationListeners(): void {
        const handleNavigation = () => {
            logger.debug('On PagerDuty site, attempting to extract data');
            if (!this.extractData()) {
                this.setupObserver();
            }
        };

        window.addEventListener('load', handleNavigation);

        const originalPushState = history.pushState;
        history.pushState = function() {
            originalPushState.apply(this, arguments as any);
            handleNavigation();
        };

        const originalReplaceState = history.replaceState;
        history.replaceState = function() {
            originalReplaceState.apply(this, arguments as any);
            handleNavigation();
        };

        window.addEventListener('popstate', handleNavigation);
    }

    cleanup(): void {
        this.observer?.disconnect();
        this.urlObserver?.disconnect();
        this.removeButton();
    }

    /**
     * AUTONOMOUS MODE INTEGRATION
     * Extract content for autonomous mode when on an incident page
     */
    async extractForAutonomousMode(): Promise<ExtractedContent | null> {
        try {
            // Only extract if on a specific incident page
            if (!this.isSpecificPage()) {
                logger.debug('[PagerDuty Autonomous] Not on an incident page, skipping');
                return null;
            }

            const incidentId = this.extractIncidentIdFromUrl();
            if (!incidentId) {
                logger.debug('[PagerDuty Autonomous] No incident ID found');
                return null;
            }

            logger.debug('[PagerDuty Autonomous] Extracting incident:', incidentId);

            // Fetch incident details using existing method
            const incidentData = await this.fetchIncidentDetails(incidentId);
            if (!incidentData) {
                logger.warn('[PagerDuty Autonomous] Failed to fetch incident details');
                return null;
            }

            // Build comprehensive content text directly from incidentData
            const contentParts = [
                `PagerDuty Incident: #${incidentData.incidentNumber || 'Unknown'}`,
                `Title: ${incidentData.title || incidentData.summary || 'No title'}`,
                `Status: ${incidentData.status || 'Unknown'}`,
                `Urgency: ${incidentData.urgency || 'Not set'}`,
                `Priority: ${incidentData.priority?.name || 'Not set'}`,
                `Service: ${incidentData.service?.name || 'Unknown service'}`,
                `Assigned To: ${incidentData.assignedTo || 'Unassigned'}`,
                `Created: ${incidentData.createdAt || 'Unknown'}`,
                `Last Updated: ${incidentData.updatedAt || 'Unknown'}`,
                '',
                'Description:',
                incidentData.description || incidentData.summary || 'No description',
            ];

            // Add escalation policy if available
            if (incidentData.escalationPolicy?.summary) {
                contentParts.push('', `Escalation Policy: ${incidentData.escalationPolicy.summary}`);
            }

            // Add teams if available
            if (incidentData.teams && incidentData.teams.length > 0) {
                const teamNames = incidentData.teams.map((t: any) => t.name || t.summary || t);
                contentParts.push(`Teams: ${teamNames.join(', ')}`);
            }

            // Add ALL timeline events (not just 5)
            if (incidentData.timeline && incidentData.timeline.length > 0) {
                contentParts.push('', `Timeline Events (${incidentData.timeline.length} total):`);
                incidentData.timeline.forEach((event: any, idx: number) => {
                    contentParts.push(`\n[${event.createdAt || event.created_at}] ${event.summary || event.message}`);
                    if (event.description || event.details) {
                        contentParts.push(`  ${event.description || event.details}`);
                    }
                });
            }

            // Add notes if available
            if (incidentData.notes && incidentData.notes.length > 0) {
                contentParts.push('', `Notes (${incidentData.notes.length}):`);
                incidentData.notes.forEach((note: any, idx: number) => {
                    contentParts.push(`\n--- Note ${idx + 1} by ${note.user?.name || note.user || 'Unknown'} ---`);
                    contentParts.push(note.content || note.text || '');
                });
            }

            // Add alerts if available
            if (incidentData.alerts && incidentData.alerts.length > 0) {
                contentParts.push('', `Alerts (${incidentData.alerts.length}):`);
                incidentData.alerts.forEach((alert: any) => {
                    contentParts.push(`  • ${alert.summary || alert.message || 'Alert'}`);
                });
            }

            // Add acknowledgements if available
            if (incidentData.acknowledgements && incidentData.acknowledgements.length > 0) {
                contentParts.push('', `Acknowledged by:`);
                incidentData.acknowledgements.forEach((ack: any) => {
                    contentParts.push(`  • ${ack.user?.name || ack.acknowledger?.name || 'User'} at ${ack.at || ack.created_at || ''}`);
                });
            }

            const text = contentParts.join('\n');

            // Quality metrics for structured PagerDuty data
            const quality: QualityMetrics = {
                score: 95, // High quality - structured data from API
                textLength: text.length,
                paragraphCount: contentParts.length,
                averageParagraphLength: text.length / contentParts.length,
                codeBlockCount: 0,
                headerCount: 6,
                imageAltTextCount: 0,
                textToHtmlRatio: 0.9,
                hasGoodStructure: true,
            };

            const url = window.location.href;
            const title = `Incident #${incidentData.incidentNumber || 'N/A'}: ${incidentData.title || incidentData.summary}`;

            // Combine into context and truncate to max token limit
            const fullContext = `Page: ${title}\nURL: ${url}\n\n${text}`;
            const MAX_TOKENS = 4000;
            const CHARS_PER_TOKEN = 4;
            const maxChars = MAX_TOKENS * CHARS_PER_TOKEN;
            const context = fullContext.length > maxChars
                ? fullContext.substring(0, fullContext.lastIndexOf(' ', maxChars))
                : fullContext;

            const extractedContent: ExtractedContent = {
                context,
                url,
                title,
                quality,
                timestamp: Date.now(),
                extractorType: 'platform-specific',
                platform: 'pagerduty',
                // Deprecated field for backward compatibility
                text,
            };

            logger.debug('[PagerDuty Autonomous] Extraction successful:', {
                incidentNumber: incidentData.incidentNumber,
                textLength: text.length,
            });

            return extractedContent;
        } catch (error) {
            logger.error('[PagerDuty Autonomous] Extraction error:', error);
            return null;
        }
    }
}
