/**
 * Content Quality Assessor
 *
 * Evaluates the quality of extracted webpage content to determine
 * if simple extraction is sufficient or if advanced processing is needed.
 */

import { QualityMetrics } from '../types.js';
import { logger } from '../../../shared/utils/logger.js';

/**
 * Assess the quality of extracted content
 */
export class ContentQualityAssessor {
    /**
     * Calculate quality metrics for given content and DOM
     */
    static assess(
        textContent: string,
        paragraphs: Element[],
        headings: Element[],
        codeBlocks: Element[],
        images: Element[],
        originalHtml: string
    ): QualityMetrics {
        const textLength = textContent.trim().length;
        const paragraphCount = paragraphs.length;
        const htmlLength = originalHtml.length;

        // Calculate metrics
        const averageParagraphLength = paragraphCount > 0
            ? textLength / paragraphCount
            : 0;

        const textToHtmlRatio = htmlLength > 0
            ? textLength / htmlLength
            : 0;

        const hasGoodStructure = this.hasGoodStructure(
            paragraphCount,
            headings.length,
            averageParagraphLength
        );

        // Calculate overall score (0-100)
        const score = this.calculateScore({
            textLength,
            paragraphCount,
            averageParagraphLength,
            codeBlockCount: codeBlocks.length,
            headerCount: headings.length,
            imageAltTextCount: images.filter(img => img.getAttribute('alt')).length,
            textToHtmlRatio,
            hasGoodStructure,
        });

        const metrics: QualityMetrics = {
            score,
            textLength,
            paragraphCount,
            averageParagraphLength,
            codeBlockCount: codeBlocks.length,
            headerCount: headings.length,
            imageAltTextCount: images.filter(img => img.getAttribute('alt')).length,
            textToHtmlRatio,
            hasGoodStructure,
        };

        logger.debug('[ContentQualityAssessor] Quality assessment:', metrics);

        return metrics;
    }

    /**
     * Calculate overall quality score (0-100)
     */
    private static calculateScore(metrics: Partial<QualityMetrics>): number {
        let score = 0;

        // Text length score (max 30 points)
        if (metrics.textLength! > 2000) score += 30;
        else if (metrics.textLength! > 1000) score += 25;
        else if (metrics.textLength! > 500) score += 20;
        else if (metrics.textLength! > 200) score += 15;
        else if (metrics.textLength! > 100) score += 10;

        // Text-to-HTML ratio score (max 30 points)
        if (metrics.textToHtmlRatio! > 0.5) score += 30;
        else if (metrics.textToHtmlRatio! > 0.4) score += 25;
        else if (metrics.textToHtmlRatio! > 0.3) score += 20;
        else if (metrics.textToHtmlRatio! > 0.2) score += 15;
        else if (metrics.textToHtmlRatio! > 0.1) score += 10;

        // Structure score (max 20 points)
        if (metrics.hasGoodStructure) score += 20;
        else if (metrics.paragraphCount! > 2) score += 10;

        // Header score (max 10 points)
        if (metrics.headerCount! > 5) score += 10;
        else if (metrics.headerCount! > 2) score += 7;
        else if (metrics.headerCount! > 0) score += 5;

        // Code blocks bonus (max 10 points) - valuable for technical content
        if (metrics.codeBlockCount! > 3) score += 10;
        else if (metrics.codeBlockCount! > 1) score += 7;
        else if (metrics.codeBlockCount! > 0) score += 5;

        return Math.min(100, score);
    }

    /**
     * Check if content has good structure
     */
    private static hasGoodStructure(
        paragraphCount: number,
        headerCount: number,
        averageParagraphLength: number
    ): boolean {
        return (
            paragraphCount > 2 &&
            headerCount > 0 &&
            averageParagraphLength > 50 &&
            averageParagraphLength < 500
        );
    }

    /**
     * Determine if simple extraction is sufficient based on quality
     */
    static isSimpleExtractionSufficient(metrics: QualityMetrics, minScore: number = 70): boolean {
        const sufficient = metrics.score >= minScore;

        logger.debug(
            `[ContentQualityAssessor] Simple extraction ${sufficient ? 'sufficient' : 'insufficient'} (score: ${metrics.score}/${minScore})`
        );

        return sufficient;
    }

    /**
     * Calculate text content density for an element
     */
    static calculateDensity(element: Element): number {
        const text = element.textContent?.trim() || '';
        const html = element.innerHTML;

        if (html.length === 0) return 0;

        return text.length / html.length;
    }

    /**
     * Check if element is likely noise (ads, nav, footer, etc.)
     */
    static isLikelyNoise(element: Element): boolean {
        const className = element.className.toString().toLowerCase();
        const id = element.id.toLowerCase();
        const role = element.getAttribute('role')?.toLowerCase() || '';

        const noisePatterns = [
            'nav', 'navigation', 'menu', 'sidebar', 'footer', 'header',
            'ad', 'advertisement', 'promo', 'banner', 'popup', 'modal',
            'cookie', 'gdpr', 'consent', 'social', 'share', 'tweet',
            'comment', 'related', 'recommend', 'suggested',
        ];

        const textContent = element.textContent?.trim() || '';

        // Very short text is likely noise
        if (textContent.length < 20) return true;

        // Check class, id, and role for noise patterns
        const combinedAttrs = `${className} ${id} ${role}`;
        if (noisePatterns.some(pattern => combinedAttrs.includes(pattern))) {
            return true;
        }

        // Check if hidden
        const style = window.getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden') {
            return true;
        }

        return false;
    }

    /**
     * Score an element for content extraction priority
     */
    static scoreElement(element: Element): number {
        let score = 0;

        // Tag-based scoring
        const tagName = element.tagName.toLowerCase();
        if (tagName === 'article') score += 25;
        else if (tagName === 'main') score += 25;
        else if (tagName === 'section') score += 15;
        else if (tagName === 'div') score += 5;

        // Class/ID based scoring
        const className = element.className.toString().toLowerCase();
        const id = element.id.toLowerCase();

        const positivePatterns = ['content', 'article', 'post', 'entry', 'main', 'body', 'text'];
        const combinedAttrs = `${className} ${id}`;

        if (positivePatterns.some(pattern => combinedAttrs.includes(pattern))) {
            score += 25;
        }

        // Paragraph count
        const paragraphs = element.querySelectorAll('p');
        score += Math.min(paragraphs.length, 10);

        // Text density
        const density = this.calculateDensity(element);
        score += density * 20;

        // Penalty for noise
        if (this.isLikelyNoise(element)) {
            score -= 50;
        }

        return Math.max(0, score);
    }
}

export default ContentQualityAssessor;
