import { ServiceAdapter, ServiceConfig } from './types.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * ServiceManager
 * Manages all service adapters and their lifecycle
 */
export class ServiceManager {
    private services: Map<string, ServiceAdapter> = new Map();
    private configs: Map<string, ServiceConfig> = new Map();
    private initialized: boolean = false;

    /**
     * Register a service adapter
     */
    registerService(service: ServiceAdapter, config?: ServiceConfig): void {
        const defaultConfig: ServiceConfig = {
            enabled: true,
            options: {}
        };

        this.services.set(service.name, service);
        this.configs.set(service.name, config || defaultConfig);

        logger.debug(`Service registered: ${service.name}`);

        // If already initialized, initialize the new service immediately
        if (this.initialized && this.isServiceEnabled(service.name)) {
            service.initialize();
        }
    }

    /**
     * Unregister a service adapter
     */
    unregisterService(serviceName: string): void {
        const service = this.services.get(serviceName);
        if (service) {
            service.cleanup?.();
            this.services.delete(serviceName);
            this.configs.delete(serviceName);
            logger.debug(`Service unregistered: ${serviceName}`);
        }
    }

    /**
     * Initialize all registered services
     */
    initializeAll(): void {
        logger.debug('Initializing all services...');

        this.services.forEach((service, name) => {
            if (this.isServiceEnabled(name)) {
                try {
                    logger.debug(`Initializing service: ${name}`);
                    service.initialize();
                } catch (error) {
                    logger.error(`Error initializing service ${name}:`, error);
                }
            } else {
                logger.debug(`Service ${name} is disabled, skipping initialization`);
            }
        });

        this.initialized = true;
        logger.debug('All services initialized');
    }

    /**
     * Get a specific service by name
     */
    getService(serviceName: string): ServiceAdapter | undefined {
        return this.services.get(serviceName);
    }

    /**
     * Get all registered services
     */
    getAllServices(): ServiceAdapter[] {
        return Array.from(this.services.values());
    }

    /**
     * Check if a service is enabled
     */
    isServiceEnabled(serviceName: string): boolean {
        const config = this.configs.get(serviceName);
        return config?.enabled ?? true;
    }

    /**
     * Enable a service
     */
    enableService(serviceName: string): void {
        const config = this.configs.get(serviceName);
        if (config) {
            config.enabled = true;
            logger.debug(`Service enabled: ${serviceName}`);

            // Initialize if manager is already initialized
            if (this.initialized) {
                const service = this.services.get(serviceName);
                service?.initialize();
            }
        }
    }

    /**
     * Disable a service
     */
    disableService(serviceName: string): void {
        const config = this.configs.get(serviceName);
        if (config) {
            config.enabled = false;
            logger.debug(`Service disabled: ${serviceName}`);

            // Cleanup if service is running
            const service = this.services.get(serviceName);
            service?.cleanup?.();
        }
    }

    /**
     * Update service configuration
     */
    updateConfig(serviceName: string, newConfig: Partial<ServiceConfig>): void {
        const config = this.configs.get(serviceName);
        if (config) {
            Object.assign(config, newConfig);
            logger.debug(`Service config updated: ${serviceName}`, newConfig);
        }
    }

    /**
     * Cleanup all services
     */
    cleanupAll(): void {
        logger.debug('Cleaning up all services...');

        this.services.forEach((service, name) => {
            try {
                logger.debug(`Cleaning up service: ${name}`);
                service.cleanup?.();
            } catch (error) {
                logger.error(`Error cleaning up service ${name}:`, error);
            }
        });

        this.initialized = false;
        logger.debug('All services cleaned up');
    }

    /**
     * Get active services (services that match current site)
     */
    getActiveServices(): ServiceAdapter[] {
        return Array.from(this.services.values()).filter(service => {
            return this.isServiceEnabled(service.name) && service.isServiceSite();
        });
    }
}
