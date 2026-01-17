/**
 * Base Extractor
 *
 * Abstract base class for all content extractors.
 * Provides common functionality and enforces interface contract.
 */

import { ExtractedContent, ExtractionConfig, IExtractor } from '../types.js';
import { logger } from '../../../shared/utils/logger.js';
import ENV from '../../../shared/config/env.js';

/**
 * Default extraction configuration
 */
export const DEFAULT_EXTRACTION_CONFIG: ExtractionConfig = {
    maxTokens: ENV.AUTONOMOUS_MODE.MAX_CONTENT_SIZE,
    includeCodeBlocks: true,
    includeLinks: true,
    includeImages: true,
    minQualityScore: ENV.AUTONOMOUS_MODE.MIN_QUALITY_SCORE,
};

/**
 * Base extractor abstract class
 */
export abstract class BaseExtractor implements IExtractor {
    abstract readonly name: string;
    protected config: ExtractionConfig;

    constructor(config?: Partial<ExtractionConfig>) {
        this.config = { ...DEFAULT_EXTRACTION_CONFIG, ...config };
    }

    /**
     * Check if this extractor can handle the current URL
     */
    abstract canHandle(url: string): boolean;

    /**
     * Extract content from the current page
     */
    abstract extract(): Promise<ExtractedContent>;

    /**
     * Get extraction configuration
     */
    getConfig(): ExtractionConfig {
        return this.config;
    }

    /**
     * Extract basic page metadata
     */
    protected extractMetadata() {
        const metadata: any = {};

        // Description
        const descriptionMeta = document.querySelector('meta[name="description"]') ||
                               document.querySelector('meta[property="og:description"]');
        if (descriptionMeta) {
            metadata.description = descriptionMeta.getAttribute('content');
        }

        // Keywords
        const keywordsMeta = document.querySelector('meta[name="keywords"]');
        if (keywordsMeta) {
            const keywords = keywordsMeta.getAttribute('content');
            metadata.keywords = keywords ? keywords.split(',').map(k => k.trim()) : [];
        }

        // Author
        const authorMeta = document.querySelector('meta[name="author"]') ||
                          document.querySelector('meta[property="article:author"]');
        if (authorMeta) {
            metadata.author = authorMeta.getAttribute('content');
        }

        // Published date
        const publishedMeta = document.querySelector('meta[property="article:published_time"]') ||
                             document.querySelector('meta[name="publish_date"]');
        if (publishedMeta) {
            metadata.publishedDate = publishedMeta.getAttribute('content');
        }

        // Modified date
        const modifiedMeta = document.querySelector('meta[property="article:modified_time"]') ||
                            document.querySelector('meta[name="last-modified"]');
        if (modifiedMeta) {
            metadata.modifiedDate = modifiedMeta.getAttribute('content');
        }

        return metadata;
    }

    /**
     * Extract code blocks from the page
     */
    protected extractCodeBlocks(): Array<{ language?: string; code: string }> {
        if (!this.config.includeCodeBlocks) return [];

        const codeBlocks: Array<{ language?: string; code: string }> = [];

        // Find code blocks
        const preElements = document.querySelectorAll('pre, code');

        preElements.forEach((element) => {
            const code = element.textContent?.trim();
            if (!code || code.length === 0) return;

            // Try to detect language from class
            const className = element.className.toString();
            const langMatch = className.match(/language-(\w+)|lang-(\w+)/);
            const language = langMatch ? (langMatch[1] || langMatch[2]) : undefined;

            codeBlocks.push({ language, code });
        });

        logger.debug(`[${this.name}] Extracted ${codeBlocks.length} code blocks`);

        return codeBlocks;
    }

    /**
     * Extract headings hierarchy
     */
    protected extractHeadings(): Array<{ level: number; text: string }> {
        const headings: Array<{ level: number; text: string }> = [];

        const headingElements = document.querySelectorAll('h1, h2, h3, h4, h5, h6');

        headingElements.forEach((element) => {
            const text = element.textContent?.trim();
            if (!text) return;

            const level = parseInt(element.tagName.substring(1), 10);
            headings.push({ level, text });
        });

        logger.debug(`[${this.name}] Extracted ${headings.length} headings`);

        return headings;
    }

    /**
     * Extract links from content
     */
    protected extractLinks(container?: Element): Array<{ text: string; href: string }> {
        if (!this.config.includeLinks) return [];

        const links: Array<{ text: string; href: string }> = [];
        const root = container || document.body;

        const linkElements = root.querySelectorAll('a[href]');

        linkElements.forEach((element) => {
            const text = element.textContent?.trim();
            const href = element.getAttribute('href');

            if (!text || !href) return;

            // Skip navigation and footer links
            const isNavLink = element.closest('nav, footer, header');
            if (isNavLink) return;

            links.push({ text, href });
        });

        logger.debug(`[${this.name}] Extracted ${links.length} links`);

        return links;
    }

    /**
     * Extract images with alt text
     */
    protected extractImages(container?: Element): Array<{ alt: string; src: string }> {
        if (!this.config.includeImages) return [];

        const images: Array<{ alt: string; src: string }> = [];
        const root = container || document.body;

        const imageElements = root.querySelectorAll('img[alt]');

        imageElements.forEach((element) => {
            const alt = element.getAttribute('alt')?.trim();
            const src = element.getAttribute('src');

            if (!alt || !src) return;

            images.push({ alt, src });
        });

        logger.debug(`[${this.name}] Extracted ${images.length} images with alt text`);

        return images;
    }

    /**
     * Truncate content to fit within token limit
     * Rough estimation: 1 token ≈ 4 characters
     */
    protected truncateToTokenLimit(text: string, maxTokens: number = this.config.maxTokens): string {
        const estimatedChars = maxTokens * 4;

        if (text.length <= estimatedChars) {
            return text;
        }

        logger.debug(`[${this.name}] Truncating content from ${text.length} to ~${estimatedChars} characters`);

        // Truncate and try to end at a sentence boundary
        const truncated = text.substring(0, estimatedChars);
        const lastPeriod = truncated.lastIndexOf('.');
        const lastNewline = truncated.lastIndexOf('\n');
        const cutoff = Math.max(lastPeriod, lastNewline);

        if (cutoff > estimatedChars * 0.8) {
            return truncated.substring(0, cutoff + 1);
        }

        return truncated + '...';
    }

    /**
     * Clean text content
     */
    protected cleanText(text: string): string {
        return text
            .replace(/\s+/g, ' ')           // Normalize whitespace
            .replace(/\n\s*\n\s*\n/g, '\n\n') // Remove excessive newlines
            .trim();
    }

    /**
     * Get page title
     */
    protected getPageTitle(): string {
        // Try og:title first
        const ogTitle = document.querySelector('meta[property="og:title"]');
        if (ogTitle) {
            const title = ogTitle.getAttribute('content');
            if (title) return title;
        }

        // Fall back to document title
        return document.title || 'Untitled';
    }

    /**
     * Get current URL
     */
    protected getCurrentUrl(): string {
        return window.location.href;
    }

    /**
     * Log extraction start
     */
    protected logExtractionStart(): void {
        logger.debug(`[${this.name}] Starting extraction for: ${this.getCurrentUrl()}`);
    }

    /**
     * Log extraction completion
     */
    protected logExtractionComplete(content: ExtractedContent): void {
        logger.debug(`[${this.name}] Extraction complete:`, {
            url: content.url,
            textLength: content.text.length,
            qualityScore: content.quality.score,
            extractorType: content.extractorType,
        });
    }
}

export default BaseExtractor;
