/**
 * Service Adapter Interface
 * Defines the contract for all service integrations
 */

export interface ServiceAdapter {
    /**
     * Unique identifier for the service
     */
    readonly name: string;

    /**
     * Check if the current page belongs to this service
     */
    isServiceSite(): boolean;

    /**
     * Check if on a specific page type (e.g., ticket page, incident page)
     */
    isSpecificPage?(): boolean;

    /**
     * Initialize the service (setup observers, listeners, etc.)
     */
    initialize(): void;

    /**
     * Extract data from the current page
     */
    extractData(): any;

    /**
     * Inject UI elements (buttons, widgets, etc.)
     */
    injectUI?(): void;

    /**
     * Clean up resources when navigating away
     */
    cleanup?(): void;
}

export interface ServiceConfig {
    /**
     * Enable/disable the service
     */
    enabled: boolean;

    /**
     * Service-specific configuration
     */
    options?: Record<string, any>;
}

export interface ButtonInjectionConfig {
    /**
     * Button text
     */
    text: string;

    /**
     * Button ID
     */
    id: string;

    /**
     * Custom styles
     */
    styles?: string;

    /**
     * Click handler
     */
    onClick: () => void | Promise<void>;
}

export interface ExtractedData {
    /**
     * Service name
     */
    service: string;

    /**
     * Timestamp of extraction
     */
    timestamp: number;

    /**
     * Extracted data
     */
    data: any;
}
