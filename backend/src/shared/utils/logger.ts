/**
 * Centralized Logger Utility
 * Controls console output based on environment variables
 */

// Environment variables injected by webpack
declare const ENABLE_LOGGING: boolean;
declare const LOG_LEVEL: string;
declare const NODE_ENV: string;

export enum LogLevel {
    ERROR = 0,
    WARN = 1,
    INFO = 2,
    DEBUG = 3
}

class Logger {
    private isEnabled: boolean;
    private logLevel: LogLevel;

    constructor() {
        // Default to development mode if not defined
        this.isEnabled = typeof ENABLE_LOGGING !== 'undefined' ? ENABLE_LOGGING : true;
        
        // Parse log level from environment
        this.logLevel = this.parseLogLevel(typeof LOG_LEVEL !== 'undefined' ? LOG_LEVEL : 'debug');
        
        // Override for production
        if (typeof NODE_ENV !== 'undefined' && NODE_ENV === 'production') {
            this.isEnabled = false;
        }
    }

    private parseLogLevel(level: string): LogLevel {
        switch (level.toLowerCase()) {
            case 'error': return LogLevel.ERROR;
            case 'warn': return LogLevel.WARN;
            case 'info': return LogLevel.INFO;
            case 'debug': return LogLevel.DEBUG;
            default: return LogLevel.DEBUG;
        }
    }

    private shouldLog(level: LogLevel): boolean {
        return this.isEnabled && level <= this.logLevel;
    }

    error(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.ERROR)) {
            console.error(`❌ ${message}`, ...args);
        }
    }

    warn(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.WARN)) {
            console.warn(`⚠️ ${message}`, ...args);
        }
    }

    info(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.INFO)) {
            console.log(`ℹ️ ${message}`, ...args);
        }
    }

    debug(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.DEBUG)) {
            console.log(`🔍 ${message}`, ...args);
        }
    }

    // Special methods for specific use cases
    success(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.INFO)) {
            console.log(`✅ ${message}`, ...args);
        }
    }

    keepalive(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.DEBUG)) {
            console.log(`💓 ${message}`, ...args);
        }
    }

    alarm(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.INFO)) {
            console.log(`⏰ ${message}`, ...args);
        }
    }

    auth(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.INFO)) {
            console.log(`🔐 ${message}`, ...args);
        }
    }

    service(message: string, ...args: any[]): void {
        if (this.shouldLog(LogLevel.INFO)) {
            console.log(`🚀 ${message}`, ...args);
        }
    }

    // Always log critical messages regardless of settings
    critical(message: string, ...args: any[]): void {
        console.error(`🚨 CRITICAL: ${message}`, ...args);
    }
}

// Export singleton instance
export const logger = new Logger();

// Convenience exports for common patterns
export const log = logger.info.bind(logger);
export const logError = logger.error.bind(logger);
export const logWarn = logger.warn.bind(logger);
export const logDebug = logger.debug.bind(logger);
export const logSuccess = logger.success.bind(logger);
export const logKeepalive = logger.keepalive.bind(logger);
export const logAlarm = logger.alarm.bind(logger);
export const logAuth = logger.auth.bind(logger);
export const logService = logger.service.bind(logger);
export const logCritical = logger.critical.bind(logger);