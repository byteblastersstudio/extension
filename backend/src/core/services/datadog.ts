import { ServiceAdapter } from './types.js';
import { logger } from '../../shared/utils/logger.js';

export class DatadogService implements ServiceAdapter {
    readonly name = 'Datadog';
    private observer?: MutationObserver;

    isServiceSite(): boolean {
        return window.location.hostname.includes('datadoghq.com');
    }

    initialize(): void {
        logger.debug('Initializing Datadog service');

        if (!this.isServiceSite()) {
            return;
        }

        // Immediate extraction
        this.extractData();

        // Set up observer
        this.setupObserver();

        // Setup simple refresh
        this.setupSimpleRefresh();
    }

    extractData(): boolean {
        try {
            const tokenElement = document.querySelector<HTMLInputElement>("#_authentication_token");
            const token = tokenElement ? (tokenElement.value || tokenElement.getAttribute("value")) : null;
            const url = window.location.hostname;
            const regionMatch = url.match(/^([a-z]+[0-9]*).datadoghq\.com$/);
            const region = regionMatch ? regionMatch[1] : null;

            if (token && region) {
                logger.debug('Captured Datadog token:', token);
                logger.debug('Captured Datadog region:', region);

                chrome.runtime.sendMessage({
                    type: "authTokenAndRegion",
                    token,
                    region,
                    timestamp: Date.now()
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        logger.warn('Error sending token and region:', chrome.runtime.lastError.message);
                    } else {
                        logger.debug('Token and region sent successfully:', response);
                    }
                });

                chrome.storage.local.set({
                    datadogLastUpdated: Date.now(),
                    datadogAuthToken: token,
                    datadogRegion: region
                });

                return true;
            }
        } catch (error) {
            logger.error('Error extracting Datadog data:', error);
        }
        return false;
    }

    private setupObserver(): void {
        logger.debug('Setting up Datadog token monitoring');

        this.observer = new MutationObserver(() => {
            if (this.extractData()) {
                this.observer?.disconnect();
            }
        });

        this.observer.observe(document, {
            childList: true,
            subtree: true
        });
    }

    private setupSimpleRefresh(): void {
        window.addEventListener('load', () => {
            logger.debug('Datadog extraction triggered by: page-load');
            this.extractData();
        });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                logger.debug('Datadog extraction triggered by: dom-ready');
                this.extractData();
            });
        }
    }

    cleanup(): void {
        this.observer?.disconnect();
    }
}
