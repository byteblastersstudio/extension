import { 
  ServiceHandler, 
  ServiceQuery, 
  ServiceResult, 
  JiraQueryParams,
  createErrorResult,
  createSuccessResult 
} from '../serviceInterface.js';
import { searchJiraWithJQL } from '../../integrations/jira.js';
import { logger } from '../../../shared/utils/logger.js';

/**
 * Jira Service Handler
 * Handles Jira issue queries using direct JQL through the new searchJiraWithJQL function
 */
export class JiraHandler implements ServiceHandler {
  
  getServiceType(): string {
    return 'jira';
  }
  
  /**
   * Validate Jira query parameters
   * Supports both new format (jql) and legacy format (primary_search) for backward compatibility
   */
  validateQuery(queryParams: any): boolean {
    try {
      if (!queryParams) {
        logger.debug('Jira query validation failed: missing query params');
        return false;
      }
      
      let search: any;
      
      // New format: jql object
      if (queryParams.jql) {
        search = queryParams.jql;
      }
      // Legacy format: primary_search object
      else if (queryParams.primary_search) {
        search = queryParams.primary_search;
      }
      else {
        logger.debug('Jira query validation failed: missing jql or primary_search object');
        return false;
      }
      
      // JQL query is required and must be a string
      const jqlQuery = search.query || search.jql;
      if (!jqlQuery || typeof jqlQuery !== 'string' || jqlQuery.trim() === '') {
        logger.debug('Jira query validation failed: query/jql is required and must be non-empty string');
        return false;
      }
      
      // Validate fields if present
      if (search.fields !== undefined && !Array.isArray(search.fields)) {
        logger.debug('Jira query validation failed: fields must be an array');
        return false;
      }
      
      // Validate max_results if present
      if (search.max_results !== undefined && (typeof search.max_results !== 'number' || search.max_results <= 0)) {
        logger.debug('Jira query validation failed: max_results must be positive number');
        return false;
      }
      
      return true;
      
    } catch (error) {
      logger.error('Error validating Jira query:', error);
      return false;
    }
  }
  
  /**
   * Execute Jira query
   * Supports both new format (jql) and legacy format (primary_search) for backward compatibility
   */
  async execute(query: ServiceQuery): Promise<ServiceResult> {
    const startTime = Date.now();
    
    try {
      const queryParams = query.query_params as JiraQueryParams;
      
      // Determine format and extract search parameters
      let search: any;
      if (queryParams.jql) {
        search = queryParams.jql;
      } else if (queryParams.primary_search) {
        search = queryParams.primary_search;
      } else {
        throw new Error('Invalid Jira query format: missing jql or primary_search object');
      }
      
      // Extract JQL query (handles both new and legacy formats)
      const jqlQuery = search.query || search.jql;
      
      logger.debug('Executing Jira query:', { format: queryParams.jql ? 'new' : 'legacy', jqlQuery });
      
      // Execute the query using new searchJiraWithJQL function
      const result = await searchJiraWithJQL(
        jqlQuery,
        search.fields,
        search.max_results
      );
      
      logger.debug(`Jira query completed: ${result.total} issues found in ${Date.now() - startTime}ms`);
      
      return createSuccessResult(
        this.getServiceType(),
        result,
        result.jqlQuery,
        result.total,
        Date.now() - startTime
      );
      
    } catch (error) {
      logger.error('Error executing Jira query:', error);
      
      let errorMessage = 'Unknown error occurred';
      if (error instanceof Error) {
        errorMessage = error.message;
        
        // Provide more specific error messages
        if (error.message.includes('Jira domain not configured') || error.message.includes('domain missing')) {
          errorMessage = 'Jira domain not configured. Please visit your Jira instance first.';
        } else if (error.message.includes('HTTP 401') || error.message.includes('authentication')) {
          errorMessage = 'Jira authentication failed. Please login to your Jira instance.';
        } else if (error.message.includes('HTTP 400') || error.message.includes('Invalid JQL') || error.message.includes('JQL')) {
          errorMessage = 'Invalid JQL query syntax. Please check your JQL query.';
        } else if (error.message.includes('HTTP 403')) {
          errorMessage = 'Access denied. You may not have permission to view these Jira issues.';
        } else if (error.message.includes('HTTP 404')) {
          errorMessage = 'Jira project or issue not found. Please check your JQL query.';
        }
      }
      
      // Always log the error for immediate visibility
      logger.error('JIRA QUERY ERROR:', errorMessage, error);
      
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
      // Test with a simple JQL query
      await searchJiraWithJQL('ORDER BY created DESC', undefined, 1);
      
      return { available: true, message: 'Jira service ready' };
      
    } catch (error) {
      let message = 'Service unavailable';
      
      if (error instanceof Error) {
        if (error.message.includes('domain not configured')) {
          message = 'Jira domain not configured';
        } else if (error.message.includes('authentication')) {
          message = 'Authentication required';
        } else {
          message = error.message;
        }
      }
      
      return { available: false, message };
    }
  }
}