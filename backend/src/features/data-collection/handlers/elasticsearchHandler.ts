import {
  ServiceHandler,
  ServiceQuery,
  ServiceResult,
  createErrorResult,
  createSuccessResult
} from '../serviceInterface.js';
import { logger } from '../../../shared/utils/logger.js';

/**
 * Elasticsearch Query Parameters Interface
 */
export interface ElasticsearchQueryParams {
  index?: string | null;  // Optional - if not provided, searches all indices
  query?: string | null;  // Lucene query string
  time_range?: {
    from?: string | number | null;
    to?: string | number | null;
  } | null;
  limit?: number;
  sort?: 'asc' | 'desc';
}

/**
 * Get stored Elasticsearch deployment URL
 */
async function getStoredDeploymentUrl(): Promise<string | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get(['elasticsearchDeploymentUrl'], (result) => {
      resolve(result.elasticsearchDeploymentUrl || null);
    });
  });
}

/**
 * Get stored Kibana version
 */
async function getStoredKbnVersion(): Promise<string | null> {
  return new Promise((resolve) => {
    chrome.storage.local.get(['elasticsearchKbnVersion'], (result) => {
      resolve(result.elasticsearchKbnVersion || '9.3.0');
    });
  });
}

/**
 * Search Elasticsearch logs via background script
 */
async function searchElasticsearchLogs(
  deploymentUrl: string,
  indexName?: string,
  query?: string,
  kbnVersion?: string
): Promise<any> {
  return new Promise((resolve, reject) => {
    chrome.runtime.sendMessage({
      action: 'fetchElasticLogs',
      deploymentUrl,
      indexName,
      query,
      kbnVersion
    }, (response) => {
      if (chrome.runtime.lastError) {
        reject(new Error(chrome.runtime.lastError.message));
      } else if (response && response.success) {
        resolve(response.data);
      } else {
        reject(new Error(response?.error || 'Failed to fetch Elasticsearch logs'));
      }
    });
  });
}

/**
 * Elasticsearch Service Handler
 * Handles Elasticsearch log queries
 */
export class ElasticsearchHandler implements ServiceHandler {

  getServiceType(): string {
    return 'elasticsearch';
  }

  /**
   * Validate Elasticsearch query parameters
   */
  validateQuery(queryParams: any): boolean {
    try {
      // Must have query params object
      if (!queryParams) {
        logger.debug('Elasticsearch query validation failed: missing query params');
        return false;
      }

      // Index can be null/undefined (means all indices) or string
      if (queryParams.index !== undefined && queryParams.index !== null && typeof queryParams.index !== 'string') {
        logger.debug('Elasticsearch query validation failed: index must be string or null');
        return false;
      }

      // Query can be null/undefined (means all logs) or string
      if (queryParams.query !== undefined && queryParams.query !== null && typeof queryParams.query !== 'string') {
        logger.debug('Elasticsearch query validation failed: query must be string or null');
        return false;
      }

      // Validate time_range if present
      if (queryParams.time_range !== undefined && queryParams.time_range !== null) {
        if (typeof queryParams.time_range !== 'object') {
          logger.debug('Elasticsearch query validation failed: time_range must be object or null');
          return false;
        }

        // Validate timestamps if provided
        if (queryParams.time_range.from !== undefined && queryParams.time_range.from !== null) {
          const from = queryParams.time_range.from;
          if (typeof from !== 'number' && typeof from !== 'string') {
            logger.debug('Elasticsearch query validation failed: from must be number or string');
            return false;
          }
        }

        if (queryParams.time_range.to !== undefined && queryParams.time_range.to !== null) {
          const to = queryParams.time_range.to;
          if (typeof to !== 'number' && typeof to !== 'string') {
            logger.debug('Elasticsearch query validation failed: to must be number or string');
            return false;
          }
        }
      }

      // Validate limit if present
      if (queryParams.limit !== undefined && (typeof queryParams.limit !== 'number' || queryParams.limit <= 0)) {
        logger.debug('Elasticsearch query validation failed: limit must be positive number');
        return false;
      }

      return true;

    } catch (error) {
      logger.error('Error validating Elasticsearch query:', error);
      return false;
    }
  }

  /**
   * Execute Elasticsearch query
   */
  async execute(query: ServiceQuery): Promise<ServiceResult> {
    const startTime = Date.now();

    try {
      const queryParams = query.query_params as ElasticsearchQueryParams;

      logger.debug('Executing Elasticsearch query:', queryParams);

      // Get authentication credentials
      const [deploymentUrl, kbnVersion] = await Promise.all([
        getStoredDeploymentUrl(),
        getStoredKbnVersion()
      ]);

      if (!deploymentUrl) {
        return createErrorResult(
          this.getServiceType(),
          'Elasticsearch deployment URL not available. Please login to Elastic Cloud first.',
          Date.now() - startTime
        );
      }

      // Execute the query
      const data = await searchElasticsearchLogs(
        deploymentUrl,
        queryParams.index || undefined,  // Pass index or undefined (searches all if not provided)
        queryParams.query || undefined,  // Pass query or undefined
        kbnVersion || undefined
      );

      // Build query string for logging
      const queryExecuted = this.buildQueryString(queryParams);

      // Count total results
      const totalCount = data?.hits?.total?.value || data?.hits?.hits?.length || 0;

      // Extract just the hits for easier consumption
      const hits = data?.hits?.hits || [];

      logger.debug(`Elasticsearch query completed: ${totalCount} results in ${Date.now() - startTime}ms`);

      return createSuccessResult(
        this.getServiceType(),
        {
          hits,
          total: totalCount,
          _meta: data?._meta,  // Include metadata about searched indices
          raw_response: data   // Include full response for advanced use
        },
        queryExecuted,
        totalCount,
        Date.now() - startTime
      );

    } catch (error) {
      logger.error('Error executing Elasticsearch query:', error);

      let errorMessage = 'Unknown error occurred';
      if (error instanceof Error) {
        errorMessage = error.message;

        // Provide more specific error messages
        if (errorMessage.includes('Not authenticated') || errorMessage.includes('no session cookie')) {
          errorMessage = 'Elasticsearch authentication not available. Please login to Elastic Cloud.';
        } else if (errorMessage.includes('deployment URL not available')) {
          errorMessage = 'Elasticsearch deployment not configured. Please visit Elastic Cloud once to configure.';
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
      const deploymentUrl = await getStoredDeploymentUrl().catch(() => null);

      if (!deploymentUrl) {
        return { available: false, message: 'Deployment URL not available' };
      }

      return { available: true, message: 'Elasticsearch service ready' };

    } catch (error) {
      return {
        available: false,
        message: `Service check failed: ${error instanceof Error ? error.message : 'Unknown error'}`
      };
    }
  }

  /**
   * Build a readable query string for logging
   */
  private buildQueryString(params: ElasticsearchQueryParams): string {
    const parts: string[] = [];

    if (params.index) {
      parts.push(`index: ${params.index}`);
    } else {
      parts.push('index: all');
    }

    if (params.query) {
      parts.push(`query: ${params.query}`);
    } else {
      parts.push('query: *');
    }

    if (params.time_range) {
      if (params.time_range.from !== undefined && params.time_range.from !== null) {
        const fromDate = typeof params.time_range.from === 'number'
          ? new Date(params.time_range.from).toISOString()
          : params.time_range.from;
        parts.push(`from: ${fromDate}`);
      } else {
        parts.push('from: no limit');
      }

      if (params.time_range.to !== undefined && params.time_range.to !== null) {
        const toDate = typeof params.time_range.to === 'number'
          ? new Date(params.time_range.to).toISOString()
          : params.time_range.to;
        parts.push(`to: ${toDate}`);
      } else {
        parts.push('to: no limit');
      }
    }

    if (params.limit) {
      parts.push(`limit: ${params.limit}`);
    }

    if (params.sort) {
      parts.push(`sort: ${params.sort}`);
    }

    return parts.join(', ');
  }
}
