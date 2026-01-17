import { ServiceAdapter } from './types.js';
import { logger } from '../../shared/utils/logger.js';

export class ElasticsearchService implements ServiceAdapter {
    readonly name = 'Elasticsearch';
    private observer?: MutationObserver;

    isServiceSite(): boolean {
        // Detect Elastic Cloud Kibana deployments
        return window.location.hostname.includes('.kb.') && 
               window.location.hostname.includes('.gcp.elastic.cloud');
    }

    initialize(): void {
        logger.debug('Initializing Elasticsearch service');

        if (!this.isServiceSite()) {
            return;
        }

        // Immediate extraction
        this.extractData();

        // Set up observer for dynamic content
        this.setupObserver();

        // Setup refresh listeners
        this.setupSimpleRefresh();
    }

    extractData(): boolean {
        try {
            const url = window.location.href;
            
            // Extract deployment info from URL
            // Pattern: https://{deploymentId}.kb.{region}.gcp.elastic.cloud
            const match = url.match(/https:\/\/([^.]+)\.kb\.([^.]+)\.gcp\.elastic\.cloud/);
            
            if (match) {
                const deploymentId = match[1];
                const region = match[2];
                const deploymentUrl = window.location.origin;
                
                logger.debug('Captured Elasticsearch deployment:', {
                    deploymentId,
                    region,
                    deploymentUrl
                });

                // Store deployment info
                chrome.storage.local.set({
                    elasticsearchDeploymentUrl: deploymentUrl,
                    elasticsearchDeploymentId: deploymentId,
                    elasticsearchRegion: region,
                    elasticsearchLastUpdated: Date.now(),
                    isElasticLoggedIn: true
                });

                // Send to background for processing
                chrome.runtime.sendMessage({
                    type: "elasticDeploymentDetected",
                    deploymentUrl,
                    deploymentId,
                    region,
                    timestamp: Date.now()
                }, (response) => {
                    if (chrome.runtime.lastError) {
                        logger.warn('Error sending Elastic deployment info:', chrome.runtime.lastError.message);
                    } else {
                        logger.debug('Elastic deployment info sent successfully:', response);
                    }
                });

                // Extract Kibana version if available
                this.extractKibanaVersion();

                return true;
            }
        } catch (error) {
            logger.error('Error extracting Elasticsearch data:', error);
        }
        return false;
    }

    private extractKibanaVersion(): void {
        try {
            // Try to extract kbn-version from meta tags or API calls
            const metaTag = document.querySelector('meta[name="kbn-version"]');
            if (metaTag) {
                const kbnVersion = metaTag.getAttribute('content');
                if (kbnVersion) {
                    chrome.storage.local.set({
                        elasticsearchKbnVersion: kbnVersion
                    });
                    logger.debug('Captured Kibana version:', kbnVersion);
                }
            }
        } catch (error) {
            logger.debug('Could not extract Kibana version:', error);
        }
    }

    private setupObserver(): void {
        logger.debug('Setting up Elasticsearch deployment monitoring');

        this.observer = new MutationObserver(() => {
            if (this.extractData()) {
                // Keep observing as user may navigate between deployments
            }
        });

        this.observer.observe(document, {
            childList: true,
            subtree: true
        });
    }

    private setupSimpleRefresh(): void {
        window.addEventListener('load', () => {
            logger.debug('Elasticsearch extraction triggered by: page-load');
            this.extractData();
        });

        if (document.readyState === 'loading') {
            document.addEventListener('DOMContentLoaded', () => {
                logger.debug('Elasticsearch extraction triggered by: dom-ready');
                this.extractData();
            });
        }

        // Monitor URL changes for SPA navigation
        let lastUrl = location.href;
        new MutationObserver(() => {
            const currentUrl = location.href;
            if (currentUrl !== lastUrl) {
                lastUrl = currentUrl;
                logger.debug('Elasticsearch URL changed, re-extracting deployment info');
                this.extractData();
            }
        }).observe(document, { subtree: true, childList: true });
    }

    cleanup(): void {
        this.observer?.disconnect();
    }
}