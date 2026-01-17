/**
 * Environment Configuration
 *
 * Centralized configuration for environment variables used throughout the extension.
 * Uses Webpack's DefinePlugin to inject environment variables at build time.
 */

/**
 * Get environment variable with fallback
 */
function getEnvVar(key: string, defaultValue: string): string {
    // @ts-ignore - process.env is injected by webpack
    return process.env[key] || defaultValue;
}

/**
 * Parse integer from environment variable
 */
function getEnvInt(key: string, defaultValue: number): number {
    // @ts-ignore
    const value = process.env[key];
    const parsed = parseInt(value, 10);
    return isNaN(parsed) ? defaultValue : parsed;
}

/**
 * Environment configuration object
 */
export const ENV = {
    /** Backend API URL */
    BACKEND_URL: getEnvVar('Backend_URL', 'https://api.trailblazerops.com'),

    /** LLM Backend URL */
    LLM_BACKEND_URL: getEnvVar('LLM_Backend_URL', 'http://a40bf59ca09a944da8709f97398a5fe9-1851354092.us-east-1.elb.amazonaws.com:8000'),

    /** Google OAuth Client ID */
    CLIENT_ID_GOOGLE: getEnvVar('Client_Id_google', '1051383338234-saiu0ov467c8426ghl592h8n0kpg5nau.apps.googleusercontent.com'),

    /** Microsoft 365 Client ID */
    CLIENT_ID_M365: getEnvVar('Client_Id_m365', 'f64d0327-6f21-45e1-9283-04228e58ee23'),

    /** M365 Tenant ID */
    M365_TENANT_ID: getEnvVar('M365_Tenant_Id', 'common'),

    /** Node environment */
    NODE_ENV: getEnvVar('NODE_ENV', 'development'),

    /** Logging configuration */
    ENABLE_LOGGING: getEnvVar('ENABLE_LOGGING', 'true') === 'true',
    LOG_LEVEL: getEnvVar('LOG_LEVEL', 'debug'),

    /** Autonomous Mode Configuration */
    AUTONOMOUS_MODE: {
        /** Maximum content size in tokens for autonomous context */
        MAX_CONTENT_SIZE: getEnvInt('MAX_CONTENT_SIZE', 4000),

        /** Cache TTL in milliseconds (default: 5 minutes) */
        CACHE_TTL: getEnvInt('AUTONOMOUS_CACHE_TTL', 5 * 60 * 1000),

        /** Maximum number of cached entries */
        MAX_CACHE_ENTRIES: getEnvInt('AUTONOMOUS_MAX_CACHE_ENTRIES', 20),

        /** Context refresh interval in milliseconds (default: 10 minutes) */
        CONTEXT_REFRESH_INTERVAL: getEnvInt('AUTONOMOUS_CONTEXT_REFRESH', 10 * 60 * 1000),

        /** Minimum quality score to accept content (0-100) */
        MIN_QUALITY_SCORE: getEnvInt('AUTONOMOUS_MIN_QUALITY_SCORE', 70),
    },
} as const;

/**
 * Check if running in development mode
 */
export const isDevelopment = ENV.NODE_ENV === 'development';

/**
 * Check if running in production mode
 */
export const isProduction = ENV.NODE_ENV === 'production';

/**
 * Validate required environment variables
 */
export function validateEnv(): boolean {
    const required = [
        'Backend_URL',
        'LLM_Backend_URL',
    ];

    // @ts-ignore
    const missing = required.filter(key => !process.env[key]);

    if (missing.length > 0) {
        console.error('Missing required environment variables:', missing);
        return false;
    }

    return true;
}

export default ENV;
