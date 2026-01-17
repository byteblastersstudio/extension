import { ServiceAdapter } from './types.js';
import { logger } from '../../shared/utils/logger.js';
import type { ExtractedContent, QualityMetrics } from '../../features/autonomous-mode/types.js';

export class JiraService implements ServiceAdapter {
    readonly name = 'Jira';
    private observer?: MutationObserver;
    private urlObserver?: MutationObserver;
    private lastUrl: string = '';

    isServiceSite(): boolean {
        return window.location.hostname.includes('atlassian.net') ||
               window.location.hostname.includes('atlassian.com');
    }

    isSpecificPage(): boolean {
        // Check if URL contains selectedIssue parameter (board/kanban view)
        const url = window.location.href;
        return url.includes('selectedIssue=');
    }

    initialize(): void {
        logger.debug('Initializing Jira service');

        if (!this.isServiceSite()) {
            return;
        }

        // Immediate extraction
        this.extractData();

        // Setup simple refresh
        this.setupSimpleRefresh();

        // Setup button injection if on ticket page
        if (this.isSpecificPage()) {
            this.setupButtonInjection();
        }

        // Monitor URL changes for SPA navigation
        this.setupUrlMonitoring();
    }

    extractData(): boolean {
        try {
            const hostname = window.location.hostname;

            if (this.isServiceSite()) {
                logger.debug('Refreshing Jira/Atlassian data for:', hostname);

                chrome.storage.local.set({
                    jiraDomain: hostname,
                    jiraLastUpdated: Date.now()
                }, () => {
                    logger.debug('Jira domain refreshed:', hostname);
                });

                const orgMatch = hostname.match(/^([^.]+)\.atlassian\.(net|com)$/);
                if (orgMatch) {
                    const orgName = orgMatch[1];
                    chrome.storage.local.set({
                        jiraOrgName: orgName,
                        jiraOrgLastUpdated: Date.now()
                    }, () => {
                        logger.debug('Jira org name refreshed:', orgName);
                    });
                }

                this.extractAuthTokens();

                return true;
            }
        } catch (error) {
            logger.error('Error extracting Jira data:', error);
        }
        return false;
    }

    injectUI(): void {
        if (this.isSpecificPage()) {
            this.injectButton();
        }
    }

    private extractIssueKeyFromUrl(): string | null {
        const urlParams = new URLSearchParams(window.location.search);
        return urlParams.get('selectedIssue');
    }

    private setupButtonInjection(): void {
        logger.debug('[Jira] Setting up button injection');

        // Try immediate injection
        setTimeout(() => this.injectButton(), 1000);

        // Setup observer for dynamic content
        this.observer = new MutationObserver(() => {
            if (this.isSpecificPage() && !document.querySelector('#duneswork-jira-help-button')) {
                this.injectButton();
            }
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    private injectButton(retryCount: number = 0): void {
        logger.debug(`[Jira Button] Attempting to inject button (retry: ${retryCount})`);

        if (document.querySelector('#duneswork-jira-help-button')) {
            logger.debug('[Jira Button] Button already exists, skipping injection');
            return;
        }

        // Extract issue key from URL to find the correct element
        const issueKey = this.extractIssueKeyFromUrl();
        if (!issueKey) {
            logger.debug('[Jira Button] Could not extract issue key from URL');
            if (retryCount < 10) {
                setTimeout(() => this.injectButton(retryCount + 1), 500);
            }
            return;
        }

        // Find all span.css-1gd7hga elements and filter by issue key text
        const allSpans = Array.from(document.querySelectorAll('span.css-1gd7hga'));
        let issueKeyElement: HTMLElement | null = null;

        for (const span of allSpans) {
            if (span.textContent?.trim() === issueKey) {
                issueKeyElement = span as HTMLElement;
                break;
            }
        }

        if (issueKeyElement) {
            logger.debug('[Jira Button] Found issue key element:', issueKeyElement.textContent);

            const button = this.createInlineButton();

            // Ensure parent has proper alignment
            const parent = issueKeyElement.parentElement;
            if (parent) {
                parent.style.display = 'inline-flex';
                parent.style.alignItems = 'center';
                parent.style.gap = '4px';

                // Insert button after the issue key element
                parent.appendChild(button);
            }

            logger.debug('[Jira Button] ✓ Button injected successfully');
            return;
        } else {
            logger.debug('[Jira Button] Issue key element not found');
        }

        // Retry if not found
        if (retryCount < 10) {
            logger.debug(`[Jira Button] Retrying in 500ms (attempt ${retryCount + 1}/10)`);
            setTimeout(() => this.injectButton(retryCount + 1), 500);
        }
    }

    private createInlineButton(): HTMLButtonElement {
        if (!chrome.runtime?.id) {
            logger.debug('[Jira Button] Extension context invalid, cannot create button');
            return document.createElement('button');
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
        button.id = 'duneswork-jira-help-button';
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

        // Prevent any layout shift on click
        button.setAttribute('type', 'button');

        // Create icon (using emoji or logo)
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
        tooltip.textContent = '✨ Need help? Let Duneswork AI analyze this ticket!';

        // Create tooltip arrow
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

        // Handle click with immediate visual reset
        button.addEventListener('click', async (e) => {
            e.preventDefault();
            e.stopPropagation();
            e.stopImmediatePropagation();

            // Immediately reset transform to prevent layout shift
            button.style.transform = 'scale(1)';
            button.style.boxShadow = '0 2px 6px rgba(107, 70, 193, 0.3)';
            tooltip.style.opacity = '0';
            tooltip.style.visibility = 'hidden';

            await this.handleButtonClick();
        });

        // Prevent mousedown from causing any visual changes
        button.addEventListener('mousedown', (e) => {
            e.preventDefault();
        });

        return container as any;
    }

    private async handleButtonClick(): Promise<void> {
        logger.debug('Jira help button clicked');

        if (!chrome.runtime?.id) {
            logger.error('Extension context is invalid');
            alert('Extension error: Please reload the page and try again');
            return;
        }

        try {
            // Extract issue key from URL
            const issueKey = this.extractIssueKeyFromUrl();
            if (!issueKey) {
                alert('Could not extract issue key from URL');
                return;
            }

            logger.debug('Extracted issue key:', issueKey);

            // Fetch ticket details via background script (no loading state on button)
            const ticketData = await this.fetchTicketDetails(issueKey);
            logger.debug('Fetched ticket data:', ticketData);

            if (!ticketData) {
                alert('Failed to fetch ticket details');
                return;
            }

            // Format context for LLM
            const { prompt, context } = this.formatTicketContext(ticketData);
            logger.debug('Generated prompt:', prompt);
            logger.debug('Generated context:', context);

            // Create new chat
            logger.debug('Creating new chat...');
            chrome.runtime.sendMessage({
                type: 'chat_create'
            }, async (chatResponse) => {
                if (chrome.runtime.lastError) {
                    logger.error('Error creating chat:', chrome.runtime.lastError);
                    alert('Failed to create chat: ' + chrome.runtime.lastError.message);
                    return;
                }

                if (chatResponse && chatResponse.success && chatResponse.data?.chat_id) {
                    const newChatId = chatResponse.data.chat_id;
                    logger.debug('[Jira] ✓ New chat created:', newChatId);

                    // Store chat ID, prompt, and context for frontend to pick up
                    await new Promise<void>((resolve, reject) => {
                        chrome.storage.local.set({
                            chatId: newChatId,
                            jiraAutoSendPrompt: prompt,
                            jiraTicketContext: context
                        }, () => {
                            if (chrome.runtime.lastError) {
                                reject(chrome.runtime.lastError);
                            } else {
                                logger.debug('[Jira] ✓ Chat data stored successfully');
                                logger.debug('[Jira] Prompt:', prompt);
                                logger.debug('[Jira] Context:', context);
                                resolve();
                            }
                        });
                    });

                    // Open side panel
                    logger.debug('[Jira] 🚀 Requesting side panel open with user gesture...');
                    chrome.runtime.sendMessage({
                        type: 'openJiraHelpWithGesture',
                        chatId: newChatId
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            logger.error('[Jira] ❌ Error opening panel:', chrome.runtime.lastError);
                            alert('Chat created! Please click the Duneswork AI extension icon to open the help panel.');
                        } else if (response && response.success) {
                            logger.debug('[Jira] ✓ Side panel opened successfully!');
                        } else {
                            logger.warn('[Jira] ⚠️ Could not auto-open panel:', response?.error);
                            alert('Chat created! Please click the Duneswork AI extension icon to view your help.');
                        }
                    });
                } else {
                    logger.error('[Jira] ❌ Failed to create chat:', chatResponse?.error);
                    alert('Failed to create chat: ' + (chatResponse?.error || 'Unknown error'));
                }
            });
        } catch (error) {
            logger.error('Error in button click handler:', error);
            alert('An error occurred. Please try again.');
        }
    }

    private async fetchTicketDetails(issueKey: string): Promise<any> {
        return new Promise((resolve) => {
            chrome.runtime.sendMessage({
                action: 'get_issue',
                issueKey: issueKey
            }, (response) => {
                if (chrome.runtime.lastError) {
                    logger.error('Error fetching ticket details:', chrome.runtime.lastError);
                    resolve(null);
                } else if (response && response.success) {
                    resolve(response.data.issue);
                } else {
                    logger.error('Failed to fetch ticket details:', response?.error);
                    resolve(null);
                }
            });
        });
    }

    private formatTicketContext(ticketData: any): { prompt: string; context: any } {
        // Build enhanced prompt with ticket details
        const issueKey = ticketData.key || 'Unknown';
        const summary = ticketData.summary || 'No summary';
        const issueType = ticketData.issueType || 'Issue';

        // Add special prefix §§HIDDEN§§ to hide this prompt from user in chat UI
        const prompt = `§§HIDDEN§§I need help with Jira ${issueType} ${issueKey}: "${summary}". Please analyze this ticket and provide:

1. Root Cause Analysis (RCA) - What might be causing this issue?
2. Potential Solutions - Step-by-step troubleshooting or resolution steps
3. Similar Issues - Have there been similar issues in the past?
4. Prevention - How can we prevent this in the future?

Please review the ticket details below and provide comprehensive assistance.`;

        const context: any = {
            ticket_details: {
                issue_key: ticketData.key || 'N/A',
                summary: ticketData.summary || 'No summary',
                description: ticketData.description || 'No description',
                status: ticketData.status?.name || 'Unknown',
                priority: ticketData.priority || 'Not set',
                assignee: ticketData.assignee?.name || 'Unassigned',
                reporter: ticketData.reporter?.name || 'Unknown',
                issue_type: ticketData.issueType || 'Issue',
                created: ticketData.created || 'Unknown',
                updated: ticketData.updated || 'Unknown',
                url: ticketData.url || ''
            }
        };

        if (ticketData.project) {
            context.ticket_details.project = {
                key: ticketData.project.key,
                name: ticketData.project.name
            };
        }

        return { prompt, context };
    }

    private removeButton(): void {
        const oldButton = document.querySelector('#duneswork-jira-help-button');
        if (oldButton) {
            oldButton.remove();
            logger.debug('[Jira] Button removed');
        }
    }

    private setupUrlMonitoring(): void {
        this.lastUrl = location.href;

        this.urlObserver = new MutationObserver(() => {
            const currentUrl = location.href;
            if (currentUrl !== this.lastUrl) {
                this.lastUrl = currentUrl;
                logger.debug('[Jira] URL changed to', currentUrl);

                this.removeButton();

                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }
        });

        this.urlObserver.observe(document, { subtree: true, childList: true });

        // Also handle browser navigation events
        const originalPushState = history.pushState;
        const originalReplaceState = history.replaceState;

        history.pushState = (...args: any[]) => {
            originalPushState.apply(history, args);
            logger.debug('[Jira] pushState detected');

            setTimeout(() => {
                this.removeButton();
                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }, 500);
        };

        history.replaceState = (...args: any[]) => {
            originalReplaceState.apply(history, args);
            logger.debug('[Jira] replaceState detected');

            setTimeout(() => {
                this.removeButton();
                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }, 500);
        };

        window.addEventListener('popstate', () => {
            logger.debug('[Jira] popstate detected');

            setTimeout(() => {
                this.removeButton();
                if (this.isSpecificPage()) {
                    this.setupButtonInjection();
                }
            }, 500);
        });
    }

    private extractAuthTokens(): void {
        try {
            logger.debug('Extracting fresh JIRA authentication data...');

            const xsrfToken = document.querySelector('meta[name="ajs-keyboardshortcut-hash"]')?.getAttribute('content') ||
                             document.querySelector('meta[name="_token"]')?.getAttribute('content') ||
                             document.querySelector('meta[name="csrf-token"]')?.getAttribute('content') ||
                             document.querySelector('meta[name="atlassian-token"]')?.getAttribute('content');

            let sessionToken = null;
            let userInfo = null;

            if ((window as any).WRM && (window as any).WRM._unparsedData) {
                const wrmData = (window as any).WRM._unparsedData;
                if (wrmData['com.atlassian.jira.plugins.jira-header-plugin:user-profile-link']) {
                    userInfo = wrmData['com.atlassian.jira.plugins.jira-header-plugin:user-profile-link'];
                }
            }

            if ((window as any).JIRA && (window as any).JIRA.Meta) {
                const meta = (window as any).JIRA.Meta;
                if (meta.get) {
                    try {
                        const loggedInUser = meta.get('remote-user');
                        const loggedInUserFullname = meta.get('remote-user-fullname');
                        if (loggedInUser) {
                            userInfo = {
                                username: loggedInUser,
                                displayName: loggedInUserFullname
                            };
                        }
                    } catch (e) {
                        // Meta.get might not be available
                    }
                }
            }

            const scriptTags = document.querySelectorAll('script');
            scriptTags.forEach(script => {
                const content = script.textContent || '';

                if (content.includes('"current-user"') || content.includes('"currentUser"')) {
                    try {
                        const matches = content.match(/"current-user":\s*({[^}]+})/);
                        if (matches) {
                            const userData = JSON.parse(matches[1]);
                            if (userData.name || userData.displayName) {
                                userInfo = userData;
                            }
                        }
                    } catch (e) {
                        // Ignore parsing errors
                    }
                }

                if (content.includes('session') && content.includes('token')) {
                    const tokenMatch = content.match(/"(?:session[tT]oken|access[tT]oken|auth[tT]oken)":\s*"([^"]+)"/);
                    if (tokenMatch) {
                        sessionToken = tokenMatch[1];
                    }
                }
            });

            const jiraAuthData: any = {
                timestamp: Date.now(),
                hostname: window.location.hostname,
                lastRefresh: new Date().toISOString()
            };

            if (xsrfToken) {
                jiraAuthData.xsrfToken = xsrfToken;
                logger.debug('Refreshed JIRA XSRF token');
            }

            if (sessionToken) {
                jiraAuthData.sessionToken = sessionToken;
                logger.debug('Refreshed JIRA session token');
            }

            if (userInfo) {
                jiraAuthData.userInfo = userInfo;
                logger.debug('Refreshed JIRA user info:', userInfo);
            }

            chrome.storage.local.set({
                jiraAuthData,
                jiraAuthLastUpdated: Date.now()
            }, () => {
                logger.debug('JIRA authentication data refreshed');
            });

        } catch (error) {
            logger.error('Error extracting JIRA auth tokens:', error);
        }
    }

    private setupSimpleRefresh(): void {
        window.addEventListener('load', () => {
            logger.debug('Jira extraction triggered by: page-load');
            this.extractData();
        });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                logger.debug('Jira extraction triggered by: dom-ready');
                this.extractData();
            });
        }
    }

    cleanup(): void {
        this.observer?.disconnect();
        this.urlObserver?.disconnect();
        this.removeButton();
    }

    /**
     * AUTONOMOUS MODE INTEGRATION
     * Extract content for autonomous mode when on a ticket page
     */
    async extractForAutonomousMode(): Promise<ExtractedContent | null> {
        try {
            // Only extract if on a specific ticket page
            if (!this.isSpecificPage()) {
                logger.debug('[Jira Autonomous] Not on a ticket page, skipping');
                return null;
            }

            const issueKey = this.extractIssueKeyFromUrl();
            if (!issueKey) {
                logger.debug('[Jira Autonomous] No issue key found');
                return null;
            }

            logger.debug('[Jira Autonomous] Extracting ticket:', issueKey);

            // Fetch ticket details using existing method
            const ticketData = await this.fetchTicketDetails(issueKey);
            if (!ticketData) {
                logger.warn('[Jira Autonomous] Failed to fetch ticket details');
                return null;
            }

            // Build comprehensive content text directly from ticketData
            const contentParts = [
                `Jira Ticket: ${ticketData.key || 'Unknown'}`,
                `Type: ${ticketData.issueType || 'Unknown'}`,
                `Summary: ${ticketData.summary || 'No summary'}`,
                `Status: ${ticketData.status?.name || 'Unknown'}`,
                `Priority: ${ticketData.priority || 'Not set'}`,
                `Assignee: ${ticketData.assignee?.name || 'Unassigned'}`,
                `Reporter: ${ticketData.reporter?.name || 'Unknown'}`,
                `Created: ${ticketData.created || 'Unknown'}`,
                `Updated: ${ticketData.updated || 'Unknown'}`,
                '',
                'Description:',
                ticketData.description || 'No description',
            ];

            // Add labels if available
            if (ticketData.labels && ticketData.labels.length > 0) {
                contentParts.push('', `Labels: ${ticketData.labels.join(', ')}`);
            }

            // Add components if available
            if (ticketData.components && ticketData.components.length > 0) {
                const componentNames = ticketData.components.map((c: any) => c.name || c);
                contentParts.push(`Components: ${componentNames.join(', ')}`);
            }

            // Add ALL comments (not just 3)
            if (ticketData.comments && ticketData.comments.length > 0) {
                contentParts.push('', `Comments (${ticketData.comments.length} total):`);
                ticketData.comments.forEach((comment: any, idx: number) => {
                    contentParts.push(`\n--- Comment ${idx + 1} by ${comment.author?.name || comment.author || 'Unknown'} ---`);
                    contentParts.push(comment.body || comment.text || '');
                    if (comment.created) {
                        contentParts.push(`(Posted: ${comment.created})`);
                    }
                });
            }

            // Add attachments info if available
            if (ticketData.attachments && ticketData.attachments.length > 0) {
                contentParts.push('', `Attachments (${ticketData.attachments.length}):`);
                ticketData.attachments.forEach((attachment: any) => {
                    contentParts.push(`  • ${attachment.filename || attachment.name || 'Unnamed file'}`);
                });
            }

            const text = contentParts.join('\n');

            // Quality metrics for structured Jira data
            const quality: QualityMetrics = {
                score: 95, // High quality - structured data from API
                textLength: text.length,
                paragraphCount: contentParts.length,
                averageParagraphLength: text.length / contentParts.length,
                codeBlockCount: 0,
                headerCount: 9,
                imageAltTextCount: ticketData.attachments?.length || 0,
                textToHtmlRatio: 0.9,
                hasGoodStructure: true,
            };

            const url = window.location.href;
            const title = `${ticketData.key || 'Jira'}: ${ticketData.summary || 'Issue'}`;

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
                platform: 'jira',
                // Deprecated field for backward compatibility
                text,
            };

            logger.debug('[Jira Autonomous] Extraction successful:', {
                issueKey: ticketData.key,
                textLength: text.length,
            });

            return extractedContent;
        } catch (error) {
            logger.error('[Jira Autonomous] Extraction error:', error);
            return null;
        }
    }
}
