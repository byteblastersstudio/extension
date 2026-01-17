/**
 * Autonomous Mode Feature - Type Definitions
 *
 * This module contains all TypeScript interfaces and types for the autonomous mode feature.
 * Autonomous mode automatically extracts webpage context and provides it to the chatbot.
 */

/**
 * Extracted content from a webpage
 */
export interface ExtractedContent {
    /** Combined context - ALL page content in one string (title, URL, and all visible text) */
    context: string;

    /** Original URL of the page */
    url: string;

    /** Page title */
    title: string;

    /** Quality metrics for the extraction */
    quality: QualityMetrics;

    /** Timestamp of extraction */
    timestamp: number;

    /** Extractor type used */
    extractorType: 'platform-specific' | 'generic-advanced' | 'generic-simple';

    /** Platform name if platform-specific extractor was used */
    platform?: string;

    // DEPRECATED - kept for backward compatibility, will be removed
    /** @deprecated Use context instead */
    text?: string;
    /** @deprecated Use context instead */
    metadata?: any;
    /** @deprecated Use context instead */
    codeBlocks?: any[];
    /** @deprecated Use context instead */
    headings?: any[];
    /** @deprecated Use context instead */
    links?: any[];
    /** @deprecated Use context instead */
    images?: any[];
}

/**
 * Quality metrics for assessing extracted content
 */
export interface QualityMetrics {
    /** Quality score (0-100) */
    score: number;

    /** Total text length in characters */
    textLength: number;

    /** Number of paragraphs */
    paragraphCount: number;

    /** Average paragraph length */
    averageParagraphLength: number;

    /** Number of code blocks */
    codeBlockCount: number;

    /** Number of headers/headings */
    headerCount: number;

    /** Number of images with alt text */
    imageAltTextCount: number;

    /** Ratio of text to HTML (higher is better) */
    textToHtmlRatio: number;

    /** Whether content has good structure */
    hasGoodStructure: boolean;
}

/**
 * Configuration for content extraction
 */
export interface ExtractionConfig {
    /** Maximum content size in tokens */
    maxTokens: number;

    /** Whether to include code blocks */
    includeCodeBlocks: boolean;

    /** Whether to include links */
    includeLinks: boolean;

    /** Whether to include images */
    includeImages: boolean;

    /** Minimum quality score to accept (0-100) */
    minQualityScore: number;
}

/**
 * Context state for tracking what has been sent
 */
export interface ContextState {
    /** Current chat ID */
    chatId: string;

    /** Current URL */
    url: string;

    /** Timestamp when context was sent */
    timestamp: number;

    /** Whether context has been sent for this URL + chat combination */
    contextSent: boolean;

    /** Hash of the content sent (for deduplication) */
    contentHash?: string;
}

/**
 * Cached context entry
 */
export interface CachedContext {
    /** The extracted content */
    content: ExtractedContent;

    /** Expiry timestamp */
    expiry: number;

    /** URL this context is for */
    url: string;
}

/**
 * Autonomous mode settings stored in chrome.storage
 */
export interface AutonomousModeSettings {
    /** Whether autonomous mode is enabled */
    enabled: boolean;

    /** Current page context (if available) */
    currentPageContext?: ExtractedContent;

    /** Last context state (for memory-aware sending) */
    lastContextState?: ContextState;

    /** Extraction configuration */
    config?: ExtractionConfig;
}

/**
 * URL pattern for platform detection
 */
export interface URLPattern {
    /** Pattern name/platform */
    name: string;

    /** Regex pattern or hostname to match */
    pattern: RegExp | string;

    /** Extractor class/function to use */
    extractorType: 'jira' | 'pagerduty' | 'servicetrax' | 'datadog' | 'github' | 'confluence' | 'slack' | 'stackoverflow' | 'generic';

    /** Priority (higher = checked first) */
    priority: number;
}

/**
 * Base interface for all extractors
 */
export interface IExtractor {
    /** Extractor name */
    readonly name: string;

    /** Check if this extractor can handle the current page */
    canHandle(url: string): boolean;

    /** Extract content from the page */
    extract(): Promise<ExtractedContent>;

    /** Get extraction configuration */
    getConfig?(): ExtractionConfig;
}

/**
 * Message payload for autonomous context
 */
export interface AutonomousContextPayload {
    /** The user's actual message */
    userMessage: string;

    /** The extracted page context */
    pageContext: ExtractedContent;

    /** Whether this is the first time sending context for this URL */
    isFirstContextSend: boolean;

    /** System prompt for the LLM */
    systemPrompt: string;
}

/**
 * Storage keys for autonomous mode
 */
export enum StorageKeys {
    AUTONOMOUS_MODE_ENABLED = 'autonomousModeEnabled',
    CURRENT_PAGE_CONTEXT = 'currentPageContext',
    LAST_CONTEXT_STATE = 'lastContextState',
    CONTEXT_CACHE = 'contextCache',
    EXTRACTION_CONFIG = 'extractionConfig',
}

/**
 * Event types for autonomous mode
 */
export enum AutonomousEventType {
    URL_CHANGED = 'autonomous:url-changed',
    TAB_CHANGED = 'autonomous:tab-changed',
    EXTRACTION_STARTED = 'autonomous:extraction-started',
    EXTRACTION_COMPLETED = 'autonomous:extraction-completed',
    EXTRACTION_FAILED = 'autonomous:extraction-failed',
    CONTEXT_CACHED = 'autonomous:context-cached',
    CONTEXT_SENT = 'autonomous:context-sent',
}

/**
 * Autonomous mode event
 */
export interface AutonomousEvent {
    type: AutonomousEventType;
    data?: any;
    timestamp: number;
}
