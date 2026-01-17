/**
 * Generic Web Extractor
 *
 * Simple approach: Extract all visible text including Shadow DOM
 */

import { BaseExtractor } from './BaseExtractor.js';
import { ExtractedContent } from '../types.js';
import { logger } from '../../../shared/utils/logger.js';
import { ENV } from '../../../shared/config/env.js';

export class GenericWebExtractor extends BaseExtractor {
    readonly name = 'GenericWeb';

    canHandle(url: string): boolean {
        return true; // Fallback for all URLs
    }

    async extract(): Promise<ExtractedContent> {
        this.logExtractionStart();
        const result = this.extractAllText();
        this.logExtractionComplete(result);
        return result;
    }

    /**
     * Extract ALL visible text including Shadow DOM
     */
    private extractAllText(): ExtractedContent {
        logger.debug('[GenericWebExtractor] Extracting all visible text with Shadow DOM');

        // Get all text including shadow DOM
        const text = this.getAllTextIncludingShadowDOM(document.body);

        // Get URL and title
        const currentUrl = this.getCurrentUrl();
        const title = this.getPageTitle();
        const header = `Page: ${title}\nURL: ${currentUrl}\n\n`;

        // Combine into context
        const fullContext = `${header}${text}`;
        const context = this.truncateToTokenLimit(fullContext);

        // Detailed logging
        const stats = {
            url: currentUrl,
            originalLength: fullContext.length,
            truncatedLength: context.length,
            textLength: text.length,
            wasTruncated: fullContext.length > context.length,
            sample: context.substring(0, 300),
            wordCount: text.split(/\s+/).length,
        };

        console.log('[GenericWebExtractor] Extraction complete:', stats);
        logger.debug('[GenericWebExtractor] Full stats:', stats);

        return {
            context,
            url: currentUrl,
            title,
            quality: {
                score: 100,
                textLength: context.length,
                paragraphCount: 0,
                averageParagraphLength: 0,
                codeBlockCount: 0,
                headerCount: 0,
                imageAltTextCount: 0,
                textToHtmlRatio: 1.0,
                hasGoodStructure: true,
            },
            timestamp: Date.now(),
            extractorType: 'generic-simple',
            text, // deprecated field
        };
    }

    /**
     * Get all text from element including shadow DOM
     */
    private getAllTextIncludingShadowDOM(root: HTMLElement): string {
        // Only ignore truly non-content tags
        const IGNORE_TAGS = new Set([
            'SCRIPT', 'STYLE', 'NOSCRIPT', 'IFRAME', 'META',
            'HEAD', 'LINK', 'OBJECT', 'EMBED'
        ]);

        const textParts: string[] = [];
        const processedShadowRoots = new Set<ShadowRoot>();

        /**
         * Check if element is visible (less strict)
         */
        const isVisible = (element: HTMLElement): boolean => {
            try {
                const style = window.getComputedStyle(element);

                // Only check the most basic visibility properties
                if (style.display === 'none') return false;
                if (style.visibility === 'hidden') return false;

                // Don't check opacity or offsetParent - too strict
                return true;
            } catch (e) {
                return true; // If we can't check, assume visible
            }
        };

        /**
         * Check if text looks like CSS or code
         */
        const looksLikeCSS = (text: string): boolean => {
            // Must have reasonable length to be CSS
            if (text.length < 50) return false;

            // Check for CSS-specific patterns (need multiple matches)
            let cssIndicators = 0;

            // Has multiple CSS property-value pairs
            if (/[\w-]+\s*:\s*[^:]+;.*[\w-]+\s*:\s*[^:]+;/.test(text)) cssIndicators++;

            // Has CSS class/id selectors with braces
            if (/[.#][\w-]+\s*\{/.test(text)) cssIndicators++;

            // Has multiple CSS units in short span
            if ((text.match(/\d+(px|em|rem|vh|vw|%)/g) || []).length >= 3) cssIndicators++;

            // Has display properties with braces
            if (/\{[^}]*(display|flex|grid|position)[^}]*\}/.test(text)) cssIndicators++;

            // Likely CSS if 2+ indicators
            return cssIndicators >= 2;
        };

        /**
         * Extract text nodes using TreeWalker
         */
        const extractTextFromRoot = (rootNode: Node) => {
            const walker = document.createTreeWalker(
                rootNode,
                NodeFilter.SHOW_TEXT,
                null
            );

            let node: Node | null;
            while ((node = walker.nextNode())) {
                const parent = node.parentElement;
                if (!parent) continue;

                // Skip only truly non-content tags
                if (IGNORE_TAGS.has(parent.tagName)) continue;

                // Check if parent is visible
                if (!isVisible(parent)) continue;

                const text = node.nodeValue?.trim();
                if (!text) continue;

                // Only filter if it really looks like CSS (strict check)
                if (looksLikeCSS(text)) {
                    logger.debug('[GenericWebExtractor] Filtered CSS-like text:', text.substring(0, 100));
                    continue;
                }

                textParts.push(text);
            }
        };

        /**
         * Extract form field values (input, textarea, select)
         */
        const extractFormFields = (rootNode: Node) => {
            if (!(rootNode instanceof Element)) return;

            // Find all input, textarea, and select elements
            const inputs = rootNode.querySelectorAll('input, textarea, select');

            inputs.forEach((field) => {
                if (!(field instanceof HTMLElement)) return;
                if (!isVisible(field)) return;

                let fieldText = '';

                // Get label if exists
                const label = field.closest('label') ||
                              (field.id ? document.querySelector(`label[for="${field.id}"]`) : null);
                const labelText = label?.textContent?.trim();

                if (field instanceof HTMLInputElement) {
                    const type = field.type.toLowerCase();

                    // Skip hidden, password, file inputs
                    if (['hidden', 'password', 'file', 'submit', 'button', 'image'].includes(type)) {
                        return;
                    }

                    // Handle different input types
                    if (['checkbox', 'radio'].includes(type)) {
                        if (field.checked) {
                            fieldText = labelText || field.value || field.name || 'checked';
                        }
                    } else if (field.value && field.value.trim()) {
                        fieldText = `${labelText ? labelText + ': ' : ''}${field.value}`;
                    } else if (field.placeholder) {
                        fieldText = `${labelText ? labelText + ' ' : ''}(placeholder: ${field.placeholder})`;
                    }
                } else if (field instanceof HTMLTextAreaElement) {
                    if (field.value && field.value.trim()) {
                        fieldText = `${labelText ? labelText + ': ' : ''}${field.value}`;
                    } else if (field.placeholder) {
                        fieldText = `${labelText ? labelText + ' ' : ''}(placeholder: ${field.placeholder})`;
                    }
                } else if (field instanceof HTMLSelectElement) {
                    const selectedOption = field.options[field.selectedIndex];
                    if (selectedOption) {
                        fieldText = `${labelText ? labelText + ': ' : ''}${selectedOption.text}`;
                    }
                }

                if (fieldText) {
                    textParts.push(fieldText);
                }
            });
        };

        /**
         * Recursively find and process shadow DOMs
         */
        const processShadowDOM = (element: Element) => {
            // Process shadow root if it exists
            if (element.shadowRoot && !processedShadowRoots.has(element.shadowRoot)) {
                processedShadowRoots.add(element.shadowRoot);
                extractTextFromRoot(element.shadowRoot);
                extractFormFields(element.shadowRoot);
            }

            // Recursively check children for shadow roots
            const children = Array.from(element.children);
            children.forEach(child => processShadowDOM(child));
        };

        // Extract text from main document
        extractTextFromRoot(root);

        // Extract form field values
        extractFormFields(root);

        // Extract text from all shadow DOMs
        processShadowDOM(root);

        // Combine and clean up
        const combined = textParts.join(' ');
        const cleaned = combined.replace(/\s+/g, ' ').trim();

        logger.debug('[GenericWebExtractor] Extracted text length:', cleaned.length);
        return cleaned;
    }

    /**
     * Truncate text to stay within token limit
     */
    protected truncateToTokenLimit(text: string): string {
        const MAX_TOKENS = ENV.AUTONOMOUS_MODE.MAX_CONTENT_SIZE || 4000;
        const CHARS_PER_TOKEN = 4;
        const maxChars = MAX_TOKENS * CHARS_PER_TOKEN;

        if (text.length <= maxChars) {
            return text;
        }

        // Truncate at word boundary
        const truncated = text.substring(0, text.lastIndexOf(' ', maxChars));
        return truncated;
    }
}
