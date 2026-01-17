import { ServiceAdapter } from './types.js';
import { logger } from '../../shared/utils/logger.js';
import type { ExtractedContent, QualityMetrics } from '../../features/autonomous-mode/types.js';

export class ServiceTraxService implements ServiceAdapter {
    readonly name = 'ServiceTrax';
    private observer?: MutationObserver;
    private urlObserver?: MutationObserver;
    private lastUrl: string = '';

    isServiceSite(): boolean {
        const url = window.location.href;
        return url.includes('localhost:5173/tickets') || url.includes('servicetrax.networkats.net/tickets');
    }

    isSpecificPage(): boolean {
        const url = window.location.href;
        const ticketPagePattern = /\/tickets\/[a-zA-Z0-9]+/;
        return this.isServiceSite() && ticketPagePattern.test(url);
    }

    /**
     * Extract ticket ID from URL
     */
    private extractTicketIdFromUrl(): string | null {
        const url = window.location.href;
        const match = url.match(/\/tickets\/([a-zA-Z0-9]+)/);
        return match ? match[1] : null;
    }

    initialize(): void {
        logger.debug('Initializing ServiceTrax service');

        if (!this.isServiceSite()) {
            return;
        }

        logger.debug('On ServiceTrax site, setting up monitoring');

        // Initial injection
        this.handleInjection();

        // Setup observer for dynamic content
        this.setupContentObserver();

        // Setup URL change monitoring
        this.setupUrlMonitoring();

        // Setup navigation listeners
        this.setupNavigationListeners();
    }

    extractData(): any {
        const ticketInfo = document.querySelector('nav[aria-label="breadcrumb"] li:last-child span[role="link"]')?.textContent || '';
        const [ticketNumber, ...titleParts] = ticketInfo.split('|');

        const comments: any[] = [];
        const commentContainers = document.querySelectorAll('div[data-v-af99489d] .rounded-md.border.border-border');
        commentContainers.forEach(container => {
            const author = container.querySelector('h2.text-sm.font-semibold')?.textContent;
            const type = container.querySelector('span.text-xs.font-semibold')?.textContent;
            const timestamp = container.querySelector('.pr-3.flex.items-center')?.textContent;
            const content = container.querySelector('.tiptap.ProseMirror')?.textContent;

            if (author || content) {
                comments.push({ author, type, timestamp, content });
            }
        });

        const extractedData: any = {
            ticketNumber: ticketNumber?.trim(),
            title: titleParts.join('|').trim(),
            description: document.querySelector('.echo-editor .tiptap.ProseMirror p')?.textContent,
            category: (this.getByXPath("//div[text()='Category']/following-sibling::div//input") as HTMLInputElement)?.value,
            status: this.getByXPath("//div[text()='Status']/following-sibling::div//span[contains(@class,'capitalize')]")?.textContent,
            priority: document.querySelector('span.text-xs.font-semibold.text-white')?.textContent,
            team: (this.getByXPath("//div[text()='Team']/following-sibling::div//input") as HTMLInputElement)?.value,
            assignee: (this.getByXPath("//div[text()='Assignee']/following-sibling::div//input") as HTMLInputElement)?.value,
            company: this.getByXPath("//div[text()='Company']/following-sibling::span//div[contains(@class,'truncate')]")?.textContent,
            contact: (this.getByXPath("//div[text()='Contact']/following-sibling::div//input") as HTMLInputElement)?.value,
            email: this.getByXPath("//div[text()='Email']/following-sibling::span//div[contains(@class,'truncate')]")?.textContent,
            phone: this.getByXPath("//div[text()='Phone Number']/following-sibling::span//div[contains(@class,'truncate')]")?.textContent,
            date: this.getByXPath("//div[text()='Date']/following-sibling::span//div[contains(@class,'truncate')]")?.textContent,
            time: this.getByXPath("//div[text()='Time']/following-sibling::span//div[contains(@class,'truncate')]")?.textContent,
            timeToRespond: this.getByXPath("//p[text()='Time to Respond']/following-sibling::p")?.textContent,
            timeToResolved: this.getByXPath("//p[text()='Time to Resolved']/following-sibling::p")?.textContent,
            comments: comments
        };

        const hasMinimalData = extractedData.ticketNumber || extractedData.title || extractedData.description;
        if (!hasMinimalData) {
            extractedData.rawText = this.extractAllText();
        }

        return extractedData;
    }

    injectUI(): void {
        this.injectButton();
    }

    private handleInjection(): void {
        logger.debug('[ServiceTrax] Checking if on ticket page:', window.location.href);

        if (this.isSpecificPage()) {
            logger.debug('[ServiceTrax] On ticket page, attempting injection');

            setTimeout(() => {
                const ticketData = this.extractData();
                const hasData = ticketData.ticketNumber || ticketData.title || ticketData.rawText;

                if (hasData && !document.querySelector('#Duneswork AI-help-button')) {
                    this.injectButton();
                }
            }, 1500);
        } else {
            logger.debug('[ServiceTrax] Not on ticket page, removing button if exists');
            this.removeButton();
        }
    }

    private injectButton(retryCount: number = 0): void {
        logger.debug(`[ServiceTrax Button] Attempting to inject button (retry: ${retryCount})`);

        if (document.querySelector('#Duneswork AI-help-button')) {
            logger.debug('[ServiceTrax Button] Button already exists, skipping injection');
            return;
        }

        const h2Element = document.querySelector('h2') as HTMLElement;

        if (h2Element) {
            logger.debug('[ServiceTrax Button] Found h2 element:', h2Element.textContent);

            const titleContainer = h2Element.parentElement;

            if (titleContainer) {
                logger.debug('[ServiceTrax Button] Found title container:', titleContainer.className);

                const containerText = titleContainer.textContent || '';
                const hasCompleteTitle = containerText.includes('|') && containerText.split('|')[1].trim().length > 5;

                logger.debug('[ServiceTrax Button] Container text:', containerText);
                logger.debug('[ServiceTrax Button] Has complete title:', hasCompleteTitle);

                if (!hasCompleteTitle && retryCount < 10) {
                    logger.debug(`[ServiceTrax Button] Waiting for complete title, retrying in 300ms (attempt ${retryCount + 1}/10)`);
                    setTimeout(() => this.injectButton(retryCount + 1), 300);
                    return;
                }

                logger.debug('[ServiceTrax Button] Injecting button into title container');
                this.insertButtonIntoContainer(titleContainer);
                logger.debug('[ServiceTrax Button] ✓ Button injected successfully into title container');
                return;
            } else {
                logger.debug('[ServiceTrax Button] No parent container found for h2');
            }
        } else {
            logger.debug('[ServiceTrax Button] No h2 element found');
        }

        if (retryCount < 5) {
            logger.debug(`[ServiceTrax Button] Retrying in 500ms (attempt ${retryCount + 1}/5)`);
            setTimeout(() => this.injectButton(retryCount + 1), 500);
            return;
        }

        // Fallback: Insert after breadcrumb
        logger.debug('[ServiceTrax Button] Max retries reached, using breadcrumb fallback');
        const breadcrumb = document.querySelector('nav[aria-label="breadcrumb"]');
        if (breadcrumb) {
            logger.debug('[ServiceTrax Button] Found breadcrumb, injecting button after it');
            const button = this.createInlineButton();
            const wrapper = document.createElement('div');
            wrapper.style.cssText = 'padding: 12px 0; margin: 0;';
            wrapper.appendChild(button);
            breadcrumb.parentElement?.insertBefore(wrapper, breadcrumb.nextSibling);
            logger.debug('[ServiceTrax Button] ✓ Button injected successfully using breadcrumb fallback');
            return;
        } else {
            logger.debug('[ServiceTrax Button] ✗ No breadcrumb found, button injection failed');
        }
    }

    private insertButtonIntoContainer(container: Element): void {
        logger.debug('[ServiceTrax Button] Creating inline button');
        const button = this.createInlineButton();

        logger.debug('[ServiceTrax Button] Appending button to container');
        container.appendChild(button);
        logger.debug('[ServiceTrax Button] Button appended to DOM');
    }

    private createInlineButton(): HTMLButtonElement {
        if (!chrome.runtime?.id) {
            logger.debug('[ServiceTrax Button] Extension context invalid, cannot create button');
            return document.createElement('button');
        }

        const button = document.createElement('button');
        button.id = 'Duneswork AI-help-button';
        button.style.cssText = `
            display: inline-flex;
            align-items: center;
            gap: 4px;
            padding: 4px 10px;
            background: linear-gradient(135deg, #6B46C1 0%, #9333EA 100%);
            color: white;
            border: none;
            border-radius: 4px;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            box-shadow: 0 1px 4px rgba(107, 70, 193, 0.3);
            transition: all 0.2s ease;
            margin-left: 10px;
            vertical-align: middle;
            line-height: 1;
        `;

        const logoIcon = document.createElement('img');
        logoIcon.src = chrome.runtime.getURL('icons/logo.png');
        logoIcon.style.cssText = 'width: 16px; height: 16px;';

        const buttonText = document.createElement('span');
        buttonText.textContent = 'Get Help';

        button.appendChild(logoIcon);
        button.appendChild(buttonText);

        button.addEventListener('mouseenter', () => {
            button.style.transform = 'translateY(-2px)';
            button.style.boxShadow = '0 4px 12px rgba(107, 70, 193, 0.4)';
        });

        button.addEventListener('mouseleave', () => {
            button.style.transform = 'translateY(0)';
            button.style.boxShadow = '0 2px 8px rgba(107, 70, 193, 0.3)';
        });

        button.addEventListener('click', async () => {
            await this.handleButtonClick();
        });

        return button;
    }

    private async handleButtonClick(): Promise<void> {
        logger.debug('ServiceTrax help button clicked');

        if (!chrome.runtime?.id) {
            logger.error('Extension context is invalid');
            alert('Extension error: Please reload the page and try again');
            return;
        }

        try {
            const ticketData = this.extractData();
            logger.debug('Extracted ticket data:', ticketData);

            const { prompt, context } = this.formatTicketContext(ticketData);
            logger.debug('Generated prompt:', prompt);
            logger.debug('Generated context:', context);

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
                    logger.debug('New chat created:', newChatId);

                    await new Promise<void>((resolve, reject) => {
                        chrome.storage.local.set({
                            chatId: newChatId,
                            serviceTraxAutoSendPrompt: prompt,
                            serviceTraxTicketContext: context
                        }, () => {
                            if (chrome.runtime.lastError) {
                                reject(chrome.runtime.lastError);
                            } else {
                                logger.debug('ServiceTrax data stored successfully');
                                resolve();
                            }
                        });
                    });

                    logger.debug('Requesting side panel open with user gesture...');
                    chrome.runtime.sendMessage({
                        type: 'openServiceTraxHelpWithGesture',
                        chatId: newChatId
                    }, (response) => {
                        if (chrome.runtime.lastError) {
                            logger.error('Error:', chrome.runtime.lastError);
                            alert('Chat created! Please click the Duneswork AI extension icon to open the help panel.');
                        } else if (response && response.success) {
                            logger.debug('Side panel opened successfully!');
                        } else {
                            logger.warn('Could not auto-open panel:', response?.error);
                            alert('Chat created! Please click the Duneswork AI extension icon to view your help.');
                        }
                    });
                } else {
                    logger.error('Failed to create chat:', chatResponse?.error);
                    alert('Failed to create chat: ' + (chatResponse?.error || 'Unknown error'));
                }
            });
        } catch (error) {
            logger.error('Error in button click handler:', error);
            alert('An error occurred. Please try again.');
        }
    }

    private formatTicketContext(ticketData: any): { prompt: string; context: any } {
        // Build enhanced prompt with ticket details
        const ticketNumber = ticketData.ticketNumber || 'Unknown';
        const title = ticketData.title || 'No title';
        const category = ticketData.category || 'General';

        // Add special prefix §§HIDDEN§§ to hide this prompt from user in chat UI
        const prompt = `§§HIDDEN§§I need help with ServiceTrax ${category} ticket ${ticketNumber}: "${title}". Please analyze this ticket and provide:

1. Root Cause Analysis (RCA) - What might be causing this issue?
2. Potential Solutions - Step-by-step troubleshooting or resolution steps
3. Similar Issues - Have there been similar issues in the past?
4. Prevention - How can we prevent this in the future?

Please review the ticket details below and provide comprehensive assistance.`;

        const context: any = {
            ticket_details: {
                ticket_number: ticketData.ticketNumber || 'N/A',
                title: ticketData.title || 'No title',
                description: ticketData.description || 'No description',
                status: ticketData.status || 'Unknown',
                priority: ticketData.priority || 'Not set',
                category: ticketData.category || 'General',
                company: ticketData.company || 'N/A',
                contact: ticketData.contact || 'N/A',
                email: ticketData.email || 'N/A',
                phone: ticketData.phone || 'N/A',
                date: ticketData.date || 'N/A',
                time: ticketData.time || 'N/A',
                team: ticketData.team || 'N/A',
                assignee: ticketData.assignee || 'Unassigned'
            }
        };

        if (ticketData.comments && ticketData.comments.length > 0) {
            context.ticket_details.recent_comments = ticketData.comments.slice(0, 3).map((comment: any) => ({
                author: comment.author || 'Unknown',
                type: comment.type || 'Comment',
                content: comment.content
            }));
        }

        if (ticketData.rawText && !ticketData.description) {
            context.ticket_details.raw_text = ticketData.rawText.substring(0, 1000);
        }

        return { prompt, context };
    }

    private removeButton(): void {
        const oldButton = document.querySelector('#Duneswork AI-help-button');
        if (oldButton) {
            oldButton.remove();
            logger.debug('[ServiceTrax] Button removed (navigated away from ticket page)');
        }
    }

    private setupContentObserver(): void {
        this.observer = new MutationObserver(() => {
            if (this.isSpecificPage()) {
                const ticketData = this.extractData();
                const hasData = ticketData.ticketNumber || ticketData.title || ticketData.rawText;

                if (hasData && !document.querySelector('#Duneswork AI-help-button')) {
                    this.injectButton();
                }
            }
        });

        this.observer.observe(document.body, {
            childList: true,
            subtree: true
        });
    }

    private setupUrlMonitoring(): void {
        this.lastUrl = location.href;

        this.urlObserver = new MutationObserver(() => {
            const currentUrl = location.href;
            if (currentUrl !== this.lastUrl) {
                this.lastUrl = currentUrl;
                logger.debug('[ServiceTrax] URL changed to', currentUrl);

                this.removeButton();
                this.handleInjection();
            }
        });

        this.urlObserver.observe(document, { subtree: true, childList: true });
    }

    private setupNavigationListeners(): void {
        const originalPushState = history.pushState;
        const originalReplaceState = history.replaceState;

        history.pushState = (...args: any[]) => {
            originalPushState.apply(history, args);
            logger.debug('[ServiceTrax] pushState detected');

            setTimeout(() => {
                this.removeButton();
                this.handleInjection();
            }, 500);
        };

        history.replaceState = (...args: any[]) => {
            originalReplaceState.apply(history, args);
            logger.debug('[ServiceTrax] replaceState detected');

            setTimeout(() => {
                this.removeButton();
                this.handleInjection();
            }, 500);
        };

        window.addEventListener('popstate', () => {
            logger.debug('[ServiceTrax] popstate detected');

            setTimeout(() => {
                this.removeButton();
                this.handleInjection();
            }, 500);
        });
    }

    private getByXPath(xpath: string): Element | null {
        const result = document.evaluate(
            xpath,
            document,
            null,
            XPathResult.FIRST_ORDERED_NODE_TYPE,
            null
        );
        return result.singleNodeValue as Element | null;
    }

    private extractAllText(): string {
        const allText: string[] = [];
        const walker = document.createTreeWalker(
            document.body,
            NodeFilter.SHOW_TEXT,
            {
                acceptNode: function(node: Node): number {
                    const parent = node.parentElement;
                    if (!parent) return NodeFilter.FILTER_REJECT;

                    const tagName = parent.tagName.toLowerCase();
                    if (tagName === 'script' || tagName === 'style' || tagName === 'noscript') {
                        return NodeFilter.FILTER_REJECT;
                    }

                    const text = node.textContent?.trim() || '';
                    if (text.length === 0) {
                        return NodeFilter.FILTER_REJECT;
                    }

                    return NodeFilter.FILTER_ACCEPT;
                }
            }
        );

        let node;
        while (node = walker.nextNode()) {
            const text = node.textContent?.trim();
            if (text) {
                allText.push(text);
            }
        }

        return allText.join('\n');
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
                logger.debug('[ServiceTrax Autonomous] Not on a ticket page, skipping');
                return null;
            }

            const ticketId = this.extractTicketIdFromUrl();
            if (!ticketId) {
                logger.debug('[ServiceTrax Autonomous] No ticket ID found');
                return null;
            }

            logger.debug('[ServiceTrax Autonomous] Extracting ticket:', ticketId);

            // Extract ticket details from DOM using existing method
            const ticketData = this.extractData();

            if (!ticketData) {
                logger.warn('[ServiceTrax Autonomous] Failed to extract ticket data');
                return null;
            }

            // Build comprehensive content text directly from ticketData
            const contentParts = [
                `ServiceTrax Ticket: #${ticketId}`,
                `Title: ${ticketData.title || 'No title'}`,
                `Category: ${ticketData.category || 'Not specified'}`,
                `Status: ${ticketData.status || 'Unknown'}`,
                `Priority: ${ticketData.priority || 'Unknown'}`,
                `Company: ${ticketData.company || 'N/A'}`,
                `Contact: ${ticketData.contact || 'N/A'}`,
                `Email: ${ticketData.email || 'N/A'}`,
                `Phone: ${ticketData.phone || 'N/A'}`,
                `Team: ${ticketData.team || 'N/A'}`,
                `Assigned To: ${ticketData.assignee || 'Unassigned'}`,
                `Created: ${ticketData.date || 'Unknown'} ${ticketData.time || ''}`,
                '',
                'Description:',
                ticketData.description || ticketData.rawText || 'No description available',
            ];

            // Add all comments if available
            if (ticketData.comments && ticketData.comments.length > 0) {
                contentParts.push('', `Comments (${ticketData.comments.length} total):`);
                ticketData.comments.forEach((comment: any, idx: number) => {
                    contentParts.push(`\n--- Comment ${idx + 1} by ${comment.author || 'Unknown'} ---`);
                    contentParts.push(`Type: ${comment.type || 'Comment'}`);
                    contentParts.push(comment.content || comment.text || '');
                    if (comment.date) {
                        contentParts.push(`(Posted: ${comment.date})`);
                    }
                });
            }

            // Add history/timeline if available
            if (ticketData.history && ticketData.history.length > 0) {
                contentParts.push('', `History (${ticketData.history.length} events):`);
                ticketData.history.forEach((entry: any) => {
                    if (typeof entry === 'string') {
                        contentParts.push(`  • ${entry}`);
                    } else {
                        contentParts.push(`  • ${entry.message || entry.event || JSON.stringify(entry)}`);
                    }
                });
            }

            const text = contentParts.join('\n');

            // Quality metrics for ServiceTrax data
            const quality: QualityMetrics = {
                score: 90, // Good quality - extracted from DOM
                textLength: text.length,
                paragraphCount: contentParts.length,
                averageParagraphLength: text.length / contentParts.length,
                codeBlockCount: 0,
                headerCount: 7,
                imageAltTextCount: 0,
                textToHtmlRatio: 0.85,
                hasGoodStructure: true,
            };

            const url = window.location.href;
            const title = `Ticket #${ticketId}: ${ticketData.title || 'ServiceTrax Ticket'}`;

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
                platform: 'servicetrax',
                // Deprecated field for backward compatibility
                text,
            };

            logger.debug('[ServiceTrax Autonomous] Extraction successful:', {
                ticketId,
                textLength: text.length,
                commentsCount: ticketData.comments?.length || 0,
            });

            return extractedContent;
        } catch (error) {
            logger.error('[ServiceTrax Autonomous] Extraction error:', error);
            return null;
        }
    }
}
