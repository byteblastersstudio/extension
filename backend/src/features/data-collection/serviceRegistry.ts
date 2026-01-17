import { ServiceHandler, ServiceQuery, ServiceResult, createErrorResult } from '../data-collection/serviceInterface.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Service Registry - Manages all available service handlers
 * Provides a centralized way to register, discover, and execute services
 */
export class ServiceRegistry {
  private handlers = new Map<string, ServiceHandler>();
  
  /**
   * Register a service handler
   */
  registerService(handler: ServiceHandler): void {
    const serviceType = handler.getServiceType();
    
    if (this.handlers.has(serviceType)) {
      logger.warn(`Service ${serviceType} is already registered, overwriting...`);
    }
    
    this.handlers.set(serviceType, handler);
    logger.debug(`Registered service handler: ${serviceType}`);
  }
  
  /**
   * Get a specific service handler
   */
  getHandler(serviceType: string): ServiceHandler | null {
    return this.handlers.get(serviceType) || null;
  }
  
  /**
   * Get all supported service types
   */
  getSupportedServices(): string[] {
    return Array.from(this.handlers.keys());
  }
  
  /**
   * Check if a service type is supported
   */
  isServiceSupported(serviceType: string): boolean {
    return this.handlers.has(serviceType);
  }
  
  /**
   * Execute a single service query
   */
  async executeQuery(query: ServiceQuery): Promise<ServiceResult> {
    const startTime = Date.now();
    
    try {
      const handler = this.getHandler(query.service_type);
      
      if (!handler) {
        return createErrorResult(
          query.service_type,
          `Service type '${query.service_type}' is not supported. Available services: ${this.getSupportedServices().join(', ')}`,
          Date.now() - startTime
        );
      }
      
      // Validate query parameters
      if (!handler.validateQuery(query.query_params)) {
        return createErrorResult(
          query.service_type,
          `Invalid query parameters for service '${query.service_type}'`,
          Date.now() - startTime
        );
      }
      
      // Execute the query
      logger.debug(`Executing query for service: ${query.service_type}`);
      const result = await handler.execute(query);
      
      // Ensure execution time is set
      if (!result.execution_time_ms) {
        result.execution_time_ms = Date.now() - startTime;
      }
      
      return result;
      
    } catch (error) {
      logger.error(`Error executing query for service ${query.service_type}:`, error);
      return createErrorResult(
        query.service_type,
        error instanceof Error ? error.message : 'Unknown error occurred',
        Date.now() - startTime
      );
    }
  }
  
  /**
   * Execute multiple service queries in parallel
   */
  async executeQueries(queries: ServiceQuery[]): Promise<ServiceResult[]> {
    if (!queries || queries.length === 0) {
      logger.warn('No queries provided to execute');
      return [];
    }
    
    logger.debug(`Executing ${queries.length} service queries in parallel`);
    
    // Execute all queries in parallel with individual error handling
    const promises = queries.map(async (query) => {
      try {
        return await this.executeQuery(query);
      } catch (error) {
        // This should not happen as executeQuery handles errors internally
        // But we add this as an extra safety net
        logger.error(`Unexpected error executing query for ${query.service_type}:`, error);
        return createErrorResult(
          query.service_type,
          `Unexpected error: ${error instanceof Error ? error.message : 'Unknown error'}`
        );
      }
    });
    
    const results = await Promise.all(promises);
    
    logger.debug(`Completed ${results.length} service queries:`, {
      successful: results.filter(r => r.success).length,
      failed: results.filter(r => !r.success).length
    });
    
    return results;
  }
  
  /**
   * Get service health status for all registered services
   */
  async getServicesHealth(): Promise<Record<string, { available: boolean; message?: string }>> {
    const healthChecks: Record<string, { available: boolean; message?: string }> = {};
    
    for (const [serviceType, handler] of this.handlers) {
      try {
        if (handler.getServiceStatus) {
          healthChecks[serviceType] = await handler.getServiceStatus();
        } else {
          healthChecks[serviceType] = { available: true, message: 'Health check not implemented' };
        }
      } catch (error) {
        healthChecks[serviceType] = { 
          available: false, 
          message: error instanceof Error ? error.message : 'Health check failed'
        };
      }
    }
    
    return healthChecks;
  }
  
  /**
   * Unregister a service (useful for testing or dynamic service management)
   */
  unregisterService(serviceType: string): boolean {
    const removed = this.handlers.delete(serviceType);
    if (removed) {
      logger.debug(`Unregistered service handler: ${serviceType}`);
    }
    return removed;
  }
  
  /**
   * Clear all registered services
   */
  clearServices(): void {
    const serviceTypes = Array.from(this.handlers.keys());
    this.handlers.clear();
    logger.debug(`Cleared all service handlers: ${serviceTypes.join(', ')}`);
  }
}

// Export singleton instance
export const serviceRegistry = new ServiceRegistry();