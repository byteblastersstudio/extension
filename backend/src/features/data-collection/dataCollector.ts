import { ServiceRegistry, serviceRegistry } from '../data-collection/serviceRegistry.js';
import { ServiceQuery, ServiceResult, CollectedData, LLMResponse } from '../data-collection/serviceInterface.js';
import { DatadogHandler } from './handlers/datadogHandler.js';
import { JiraHandler } from './handlers/jiraHandler.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Data Collector Service
 * Orchestrates data collection from multiple services based on LLM queries
 */
export class DataCollector {
  private serviceRegistry: ServiceRegistry;
  
  constructor() {
    this.serviceRegistry = serviceRegistry;
    this.initializeServices();
  }
  
  /**
   * Initialize and register all available service handlers
   */
  private initializeServices(): void {
    try {
      // Register DataDog handler
      this.serviceRegistry.registerService(new DatadogHandler());
      logger.debug('Registered DataDog service handler');
      
      // Register Jira handler
      this.serviceRegistry.registerService(new JiraHandler());
      logger.debug('Registered Jira service handler');
      
      logger.info(`Data collector initialized with ${this.serviceRegistry.getSupportedServices().length} services: ${this.serviceRegistry.getSupportedServices().join(', ')}`);
      
    } catch (error) {
      logger.error('Error initializing service handlers:', error);
    }
  }
  
  /**
   * Process LLM response and collect data from specified services
   */
  async collectDataFromLLMResponse(llmResponse: LLMResponse): Promise<CollectedData | null> {
    try {
      // Check if data collection is needed
      if (!llmResponse.dataCollectionNeeded) {
        logger.debug('LLM response indicates no data collection needed');
        return null;
      }
      
      // Extract service queries from LLM response
      if (typeof llmResponse.answer === 'string') {
        logger.warn('Expected service_queries object but got string answer');
        return null;
      }
      
      const serviceQueries = llmResponse.answer.service_queries;
      if (!serviceQueries || !Array.isArray(serviceQueries) || serviceQueries.length === 0) {
        logger.warn('No valid service queries found in LLM response');
        return null;
      }
      
      logger.debug(`Processing ${serviceQueries.length} service queries from LLM`);
      
      return await this.collectData(serviceQueries);
      
    } catch (error) {
      logger.error('Error processing LLM response:', error);
      throw error;
    }
  }
  
  /**
   * Collect data from multiple services based on queries
   */
  async collectData(serviceQueries: ServiceQuery[]): Promise<CollectedData> {
    const startTime = Date.now();
    
    try {
      if (!serviceQueries || serviceQueries.length === 0) {
        return this.createEmptyResult();
      }
      
      logger.debug(`Collecting data from ${serviceQueries.length} services`);
      
      // Validate all service queries first
      const validationResults = serviceQueries.map(query => ({
        query,
        isValid: this.validateServiceQuery(query)
      }));
      
      const validQueries = validationResults
        .filter(result => result.isValid)
        .map(result => result.query);
      
      const invalidQueries = validationResults
        .filter(result => !result.isValid)
        .map(result => result.query);
      
      if (invalidQueries.length > 0) {
        logger.warn(`Found ${invalidQueries.length} invalid service queries:`, 
          invalidQueries.map(q => `${q.service_type}: validation failed`));
      }
      
      if (validQueries.length === 0) {
        logger.warn('No valid service queries to execute');
        return this.createEmptyResult();
      }
      
      // Execute all valid queries in parallel
      const results = await this.serviceRegistry.executeQueries(validQueries);
      
      // Add error results for invalid queries
      const invalidResults: ServiceResult[] = invalidQueries.map(query => ({
        service_type: query.service_type,
        success: false,
        error: 'Invalid query parameters',
        execution_time_ms: 0
      }));
      
      const allResults = [...results, ...invalidResults];
      const totalExecutionTime = Date.now() - startTime;
      
      // Create summary
      const summary = {
        total: allResults.length,
        successful: allResults.filter(r => r.success).length,
        failed: allResults.filter(r => !r.success).length,
        execution_time_ms: totalExecutionTime
      };
      
      // Create simplified results for LLM (no timing/summary data)
      const simplifiedResults = allResults.map(result => ({
        service_type: result.service_type,
        success: result.success,
        data: result.data,
        ...(result.error && { error: result.error })
      }));

      logger.info(`Data collection completed: ${allResults.filter(r => r.success).length}/${allResults.length} services successful`);
      
      if (allResults.some(r => !r.success)) {
        const failedServices = allResults
          .filter(r => !r.success)
          .map(r => `${r.service_type}: ${r.error}`)
          .join(', ');
        logger.warn(`Failed services: ${failedServices}`);
      }
      
      // Return only results for LLM context
      const collectedData = {
        results: simplifiedResults
      };
      
      // Log the structure of data that would be sent to LLM
      logger.debug('\nDATA COLLECTOR - Simplified Context for LLM:');
      logger.debug('Results:');
      simplifiedResults.forEach((result, index) => {
        logger.debug(`  ${index + 1}. ${result.service_type}:`, {
          success: result.success,
          dataCount: result.data ? (Array.isArray(result.data) ? result.data.length : 1) : 0,
          hasData: !!result.data,
          hasError: !!result.error
        });
      });
      
      return collectedData;
      
    } catch (error) {
      logger.error('Error during data collection:', error);
      
      // Return simplified error result
      return {
        results: [{
          service_type: 'system',
          success: false,
          error: error instanceof Error ? error.message : 'Unknown error during data collection'
        }]
      };
    }
  }
  
  /**
   * Get status of all registered services
   */
  async getServicesStatus(): Promise<Record<string, { available: boolean; message?: string }>> {
    try {
      logger.debug('Checking status of all registered services');
      const servicesHealth = await this.serviceRegistry.getServicesHealth();
      
      logger.debug('Services status:', Object.entries(servicesHealth)
        .map(([service, status]) => `${service}: ${status.available ? 'available' : 'unavailable'}`)
        .join(', '));
      
      return servicesHealth;
      
    } catch (error) {
      logger.error('Error checking services status:', error);
      return {};
    }
  }
  
  /**
   * Get list of supported service types
   */
  getSupportedServices(): string[] {
    return this.serviceRegistry.getSupportedServices();
  }
  
  /**
   * Validate a single service query
   */
  private validateServiceQuery(query: ServiceQuery): boolean {
    try {
      // Check basic structure
      if (!query || typeof query !== 'object') {
        return false;
      }
      
      if (!query.service_type || typeof query.service_type !== 'string') {
        return false;
      }
      
      if (!query.query_params || typeof query.query_params !== 'object') {
        logger.debug(`Unsupported query_params type: ${typeof query.query_params}`);
        return false;
      }
      
      // Check if service type is supported
      if (!this.serviceRegistry.isServiceSupported(query.service_type)) {
        logger.debug(`Unsupported service type: ${query.service_type}`);
        return false;
      }
      
      // Use service-specific validation
      const handler = this.serviceRegistry.getHandler(query.service_type);
      if (!handler) {
        logger.debug(`Handler not fetched`);
        return false;
      }
      
      return handler.validateQuery(query.query_params);
      
    } catch (error) {
      logger.error('Error validating service query:', error);
      return false;
    }
  }
  
  /**
   * Create an empty result structure
   */
  private createEmptyResult(): CollectedData {
    return {
      results: []
    };
  }
}

// Export singleton instance
export const dataCollector = new DataCollector();