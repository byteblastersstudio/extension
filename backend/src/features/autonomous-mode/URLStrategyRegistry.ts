/**
 * URL Strategy Registry
 *
 * Routes URLs to appropriate extractors based on pattern matching.
 * Maintains priority-based routing for platform-specific vs. generic extraction.
 */

import { URLPattern, IExtractor } from './types.js';
import { logger } from '../../shared/utils/logger.js';
import { GenericWebExtractor } from './extractors/GenericWebExtractor.js';

export class URLStrategyRegistry {
    private patterns: URLPattern[] = [];
    private extractorInstances: Map<string, IExtractor> = new Map();

    constructor() {
        this.registerDefaultPatterns();
    }

    /**
     * Register default URL patterns for known platforms
     */
    private registerDefaultPatterns(): void {
        // Jira
        this.register({
            name: 'Jira',
            pattern: /atlassian\.(net|com)/i,
            extractorType: 'jira',
            priority: 100,
        });

        // PagerDuty
        this.register({
            name: 'PagerDuty',
            pattern: /pagerduty\.com/i,
            extractorType: 'pagerduty',
            priority: 100,
        });

        // ServiceTrax
        this.register({
            name: 'ServiceTrax',
            pattern: /servicetrax\.networkats\.net|localhost.*\/tickets/i,
            extractorType: 'servicetrax',
            priority: 100,
        });

        // Datadog
        this.register({
            name: 'Datadog',
            pattern: /datadoghq\.com/i,
            extractorType: 'datadog',
            priority: 100,
        });

        // GitHub
        this.register({
            name: 'GitHub',
            pattern: /github\.com/i,
            extractorType: 'github',
            priority: 90,
        });

        // Confluence
        this.register({
            name: 'Confluence',
            pattern: /confluence/i,
            extractorType: 'confluence',
            priority: 90,
        });

        // Slack
        this.register({
            name: 'Slack',
            pattern: /slack\.com/i,
            extractorType: 'slack',
            priority: 90,
        });

        // Stack Overflow
        this.register({
            name: 'Stack Overflow',
            pattern: /stackoverflow\.com/i,
            extractorType: 'stackoverflow',
            priority: 80,
        });

        // Generic fallback (lowest priority)
        this.register({
            name: 'Generic',
            pattern: /.*/,  // Matches everything
            extractorType: 'generic',
            priority: 0,
        });

        logger.debug(`[URLStrategyRegistry] Registered ${this.patterns.length} URL patterns`);
    }

    /**
     * Register a new URL pattern
     */
    register(pattern: URLPattern): void {
        this.patterns.push(pattern);
        // Sort by priority (highest first)
        this.patterns.sort((a, b) => b.priority - a.priority);
    }

    /**
     * Find matching pattern for a URL
     */
    findPattern(url: string): URLPattern | null {
        for (const pattern of this.patterns) {
            if (this.matches(url, pattern.pattern)) {
                logger.debug(`[URLStrategyRegistry] Matched pattern: ${pattern.name} for ${url}`);
                return pattern;
            }
        }

        return null;
    }

    /**
     * Get extractor for a URL
     */
    getExtractor(url: string): IExtractor | null {
        const pattern = this.findPattern(url);

        if (!pattern) {
            logger.warn(`[URLStrategyRegistry] No pattern found for: ${url}`);
            return null;
        }

        // Check if we have a cached instance
        if (this.extractorInstances.has(pattern.extractorType)) {
            return this.extractorInstances.get(pattern.extractorType)!;
        }

        // Create new extractor instance
        const extractor = this.createExtractor(pattern.extractorType);

        if (extractor) {
            this.extractorInstances.set(pattern.extractorType, extractor);
        }

        return extractor;
    }

    /**
     * Create extractor instance based on type
     */
    private createExtractor(type: URLPattern['extractorType']): IExtractor | null {
        switch (type) {
            case 'generic':
                return new GenericWebExtractor();

            case 'jira':
            case 'pagerduty':
            case 'servicetrax':
                // Platform-specific extractors are handled by their services
                // Return a wrapper that delegates to the service
                return this.createPlatformExtractorWrapper(type);

            case 'datadog':
            case 'github':
            case 'confluence':
            case 'slack':
            case 'stackoverflow':
                logger.debug(`[URLStrategyRegistry] Platform-specific extractor not yet implemented for: ${type}`);
                // Fall back to generic for now
                return new GenericWebExtractor();

            default:
                logger.warn(`[URLStrategyRegistry] Unknown extractor type: ${type}`);
                return null;
        }
    }

    /**
     * Create a wrapper extractor that delegates to platform services
     */
    private createPlatformExtractorWrapper(platform: 'jira' | 'pagerduty' | 'servicetrax'): IExtractor {
        return {
            name: `${platform}Wrapper`,
            canHandle: (url: string) => true,
            extract: async () => {
                // Get the service instance from window (set by content script)
                const serviceManager = (window as any).__serviceManager;

                if (!serviceManager) {
                    logger.warn(`[URLStrategyRegistry] ServiceManager not found, falling back to generic`);
                    const genericExtractor = new GenericWebExtractor();
                    return await genericExtractor.extract();
                }

                // Get the appropriate service
                const service = serviceManager.getService(platform === 'jira' ? 'Jira' : platform === 'pagerduty' ? 'PagerDuty' : 'ServiceTrax');

                if (!service || !service.extractForAutonomousMode) {
                    logger.warn(`[URLStrategyRegistry] ${platform} service not found or doesn't support autonomous mode`);
                    const genericExtractor = new GenericWebExtractor();
                    return await genericExtractor.extract();
                }

                // Try platform-specific extraction
                const result = await service.extractForAutonomousMode();

                if (result) {
                    return result;
                }

                // Fall back to generic if platform extraction failed
                logger.debug(`[URLStrategyRegistry] Platform extraction failed for ${platform}, using generic`);
                const genericExtractor = new GenericWebExtractor();
                return await genericExtractor.extract();
            },
        };
    }

    /**
     * Check if URL matches pattern
     */
    private matches(url: string, pattern: RegExp | string): boolean {
        if (pattern instanceof RegExp) {
            return pattern.test(url);
        }

        return url.includes(pattern);
    }

    /**
     * Get all registered patterns
     */
    getPatterns(): URLPattern[] {
        return [...this.patterns];
    }

    /**
     * Clear extractor cache
     */
    clearExtractorCache(): void {
        this.extractorInstances.clear();
        logger.debug('[URLStrategyRegistry] Cleared extractor cache');
    }
}

export default URLStrategyRegistry;
