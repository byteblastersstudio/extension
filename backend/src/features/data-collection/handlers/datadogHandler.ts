import { 
  ServiceHandler, 
  ServiceQuery, 
  ServiceResult, 
  DatadogQueryParams,
  createErrorResult,
  createSuccessResult 
} from '../serviceInterface.js';
import { searchDatadogLogs, getStoredAuthToken, getStoredRegion } from '../../integrations/datadog.js';
import { logger } from '../../../shared/utils/logger.js';

/**
 * DataDog Service Handler
 * Handles DataDog log queries - expects epoch timestamps from LLM
 */
export class DatadogHandler implements ServiceHandler {
  
  getServiceType(): string {
    return 'datadog';
  }
  
  /**
   * Validate DataDog query parameters
   */
  validateQuery(queryParams: any): boolean {
    try {
      // Must have logs object
      if (!queryParams) {
        logger.debug('DataDog query validation failed: missing logs object');
        return false;
      }
      
      // Query can be null/undefined (means all queryParams) or string
      if (queryParams.query !== undefined && queryParams.query !== null && typeof queryParams.query !== 'string') {
        logger.debug('DataDog query validation failed: query must be string or null');
        return false;
      }
      
      // Validate time_range if present - expect epoch timestamps
      if (queryParams.time_range !== undefined && queryParams.time_range !== null) {
        if (typeof queryParams.time_range !== 'object') {
          logger.debug('DataDog query validation failed: time_range must be object or null');
          return false;
        }
        
        // Validate epoch timestamps if provided
        if (queryParams.time_range.from !== undefined && queryParams.time_range.from !== null) {
          if (typeof queryParams.time_range.from !== 'number' || queryParams.time_range.from < 0) {
            logger.debug('DataDog query validation failed: from must be positive epoch timestamp');
            return false;
          }
        }
        
        if (queryParams.time_range.to !== undefined && queryParams.time_range.to !== null) {
          if (typeof queryParams.time_range.to !== 'number' || queryParams.time_range.to < 0) {
            logger.debug('DataDog query validation failed: to must be positive epoch timestamp');
            return false;
          }
        }
      }
      
      // Validate limit if present
      if (queryParams.limit !== undefined && (typeof queryParams.limit !== 'number' || queryParams.limit <= 0)) {
        logger.debug('DataDog query validation failed: limit must be positive number');
        return false;
      }
      
      return true;
      
    } catch (error) {
      logger.error('Error validating DataDog query:', error);
      return false;
    }
  }
  
  /**
   * Execute DataDog query
   */
  async execute(query: ServiceQuery): Promise<ServiceResult> {
    const startTime = Date.now();
    
    try {
      const queryParams = query.query_params as DatadogQueryParams;
      
      logger.debug('Executing DataDog query:', queryParams);
      
      // Get authentication credentials
      const [token, region] = await Promise.all([
        getStoredAuthToken(),
        getStoredRegion()
      ]);
      
      if (!token || !region) {
        return createErrorResult(
          this.getServiceType(),
          'DataDog authentication credentials not available. Please login to DataDog first.',
          Date.now() - startTime
        );
      }
      
      // Parse time range - expect epoch timestamps directly
      const { from, to } = this.parseTimeRange(queryParams.time_range);
      
      // Execute the query using new searchDatadogLogs function
      const data = await searchDatadogLogs(
        token, 
        region,
        queryParams.query || undefined,  // Pass query or undefined (not null)
        from,
        to,
        queryParams.limit,
        queryParams.sort,
        queryParams.indexes
      );
      
      // Build query string for logging
      const queryExecuted = this.buildQueryString(queryParams, from, to);
      
      // Count total results
      const totalCount = Array.isArray(data) ? data.length : 0;
      
      logger.debug(`DataDog query completed: ${totalCount} results in ${Date.now() - startTime}ms`);
      
      return createSuccessResult(
        this.getServiceType(),
        data,
        queryExecuted,
        totalCount,
        Date.now() - startTime
      );
      
    } catch (error) {
      logger.error('Error executing DataDog query:', error);
      
      let errorMessage = 'Unknown error occurred';
      if (error instanceof Error) {
        errorMessage = error.message;
        
        // Provide more specific error messages
        if (error.message.includes('Auth token missing') || error.message.includes('Authentication token is not available')) {
          errorMessage = 'DataDog authentication token not available. Please login to DataDog.';
        } else if (error.message.includes('Region missing') || error.message.includes('Region is not available')) {
          errorMessage = 'DataDog region not configured. Please visit DataDog once to set region.';
        } else if (error.message.includes('Failed to search logs')) {
          errorMessage = 'Failed to search logs from DataDog. Please check your connection and query syntax.';
        }
      }
      
      return createErrorResult(
        this.getServiceType(),
        errorMessage,
        Date.now() - startTime
      );
    }
  }
  
  /**
   * Get service status
   */
  async getServiceStatus(): Promise<{ available: boolean; message?: string }> {
    try {
      const [token, region] = await Promise.all([
        getStoredAuthToken().catch(() => null),
        getStoredRegion().catch(() => null)
      ]);
      
      if (!token) {
        return { available: false, message: 'Authentication token not available' };
      }
      
      if (!region) {
        return { available: false, message: 'Region not configured' };
      }
      
      return { available: true, message: 'DataDog service ready' };
      
    } catch (error) {
      return { 
        available: false, 
        message: `Service check failed: ${error instanceof Error ? error.message : 'Unknown error'}` 
      };
    }
  }
  
  /**
   * Parse time range - expect epoch timestamps directly from LLM
   */
  private parseTimeRange(timeRange: any): { from?: number; to?: number } {
    // If no time_range provided, return undefined values (search all logs)
    if (!timeRange) {
      return { from: undefined, to: undefined };
    }
    
    const result: { from?: number; to?: number } = {};
    
    // Use provided epoch timestamps directly
    if (timeRange.from !== undefined && timeRange.from !== null) {
      result.from = timeRange.from;
    }
    
    if (timeRange.to !== undefined && timeRange.to !== null) {
      result.to = timeRange.to;
    }
    
    // Validate that from < to if both are provided
    if (result.from !== undefined && result.to !== undefined && result.from >= result.to) {
      logger.warn('DataDog time range: from time is not before to time');
      // Don't modify, let DataDog handle the invalid range
    }
    
    return result;
  }
  
  /**
   * Build a readable query string for logging
   */
  private buildQueryString(logs: any, from?: number, to?: number): string {
    const parts: string[] = [];
    
    if (logs.query) {
      parts.push(`query: ${logs.query}`);
    } else {
      parts.push('query: *');
    }
    
    if (from !== undefined) {
      parts.push(`from: ${new Date(from).toISOString()}`);
    } else {
      parts.push('from: no limit');
    }
    
    if (to !== undefined) {
      parts.push(`to: ${new Date(to).toISOString()}`);
    } else {
      parts.push('to: no limit');
    }
    
    if (logs.limit) {
      parts.push(`limit: ${logs.limit}`);
    }
    
    if (logs.sort) {
      parts.push(`sort: ${logs.sort}`);
    }
    
    if (logs.indexes && logs.indexes.length > 0) {
      parts.push(`indexes: ${logs.indexes.join(', ')}`);
    }
    
    return parts.join(', ');
  }
}