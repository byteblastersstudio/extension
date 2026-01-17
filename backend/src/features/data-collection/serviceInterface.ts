import { logger } from '../../shared/utils/logger.js';

// Core service query interface
export interface ServiceQuery {
  service_type: string;
  query_params: any;
}

// Standardized service result interface
export interface ServiceResult {
  service_type: string;
  success: boolean;
  data?: any;
  error?: string;
  query_executed?: string;
  total_count?: number;
  execution_time_ms?: number;
}

// Service handler interface that all services must implement
export interface ServiceHandler {
  /**
   * Execute a query for this service
   */
  execute(query: ServiceQuery): Promise<ServiceResult>;
  
  /**
   * Validate query parameters for this service
   */
  validateQuery(queryParams: any): boolean;
  
  /**
   * Get the service type identifier
   */
  getServiceType(): string;
  
  /**
   * Get service status (optional - for health checks)
   */
  getServiceStatus?(): Promise<{ available: boolean; message?: string }>;
}

// LLM Response types
export interface LLMResponse {
  dataCollectionNeeded: boolean;
  answer: string | {
    service_queries: ServiceQuery[];
  };
}

export interface CollectedData {
  results: Array<{
    service_type: string;
    success: boolean;
    data?: any;
    error?: string;
  }>;
}

export interface FinalRequest {
  originalPrompt: string;
  collectedData: CollectedData;
}

// Service-specific query parameter types
export interface DatadogQueryParams {
  // logs: {
    query?: string | null;
    time_range?: {
      from?: string | number | null;
      to?: string | number | null;
    } | null;
    limit?: number;
    sort?: 'asc' | 'desc';
    indexes?: string[];
  // };
}

export interface JiraQueryParams {
  // New standardized format
  jql?: {
    query: string;
    fields?: string[];
    max_results?: number;
  };
  // Legacy format for backward compatibility
  primary_search?: {
    jql: string;
    fields?: string[];
    max_results?: number;
  };
}

// Utility function to create error result
export function createErrorResult(
  serviceType: string, 
  error: string | Error,
  executionTime?: number
): ServiceResult {
  const errorMessage = error instanceof Error ? error.message : error;
  
  logger.error(`Service ${serviceType} error:`, errorMessage);
  
  return {
    service_type: serviceType,
    success: false,
    error: errorMessage,
    execution_time_ms: executionTime || 0
  };
}

// Utility function to create success result
export function createSuccessResult(
  serviceType: string,
  data: any,
  queryExecuted?: string,
  totalCount?: number,
  executionTime?: number
): ServiceResult {
  return {
    service_type: serviceType,
    success: true,
    data,
    query_executed: queryExecuted,
    total_count: totalCount,
    execution_time_ms: executionTime || 0
  };
}