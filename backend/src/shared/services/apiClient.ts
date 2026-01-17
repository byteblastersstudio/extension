// src/services/apiClient.ts
import { authService } from '../../features/auth/authService.js';
import { logger } from '../../shared/utils/logger.js';

interface ApiRequestOptions {
  endpoint: string;
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE';
  body?: any;
  requiresAuth?: boolean;
  retryOnAuth?: boolean; // New option to control retry behavior
  useFormData?: boolean; // New option for FormData requests
  useLLMBackend?: boolean; // New option to use LLM backend instead of main backend
}

interface ApiResponse<T = any> {
  success: boolean;
  data?: T;
  error?: string;
}

/**
 * API Client service that handles all API requests with authentication
 */
class ApiClient {
  private static instance: ApiClient;
  private API_BASE_URL = process.env.Backend_URL || 'https://localhost:3000';
  private LLM_BASE_URL = process.env.LLM_Backend_URL || 'http://localhost:8000';
  
  private constructor() {
    // Private constructor to enforce singleton pattern
  }

  /**
   * Get singleton instance of ApiClient
   */
  public static getInstance(): ApiClient {
    if (!ApiClient.instance) {
      ApiClient.instance = new ApiClient();
    }
    return ApiClient.instance;
  }

  /**
   * Make an authenticated API request
   */
  public async request<T = any>({
    endpoint,
    method = 'GET',
    body,
    requiresAuth = true,
    retryOnAuth = true,
    useFormData = false,
    useLLMBackend = false
  }: ApiRequestOptions): Promise<ApiResponse<T>> {
    try {
      // Build request headers with consistent JWT + App-Source
      const headers: Record<string, string> = {
        'X-App-Source': 'extension',
      };

      // Only set Content-Type for JSON requests, FormData sets its own
      if (!useFormData) {
        headers['Content-Type'] = 'application/json';
      }

      // Add authentication token if required
      if (requiresAuth) {
        const token = await authService.getAuthToken();
        
        if (!token) {
          logger.debug('No auth token available for API request');
          
          // Check if user is supposed to be authenticated
          const isAuthenticated = await authService.isAuthenticated();
          
          if (!isAuthenticated) {
            return {
              success: false,
              error: 'Authentication required. Please log in.'
            };
          } else {
            return {
              success: false,
              error: 'Authentication token is not available. Please try logging in again.'
            };
          }
        }
        
        headers['Authorization'] = `Bearer ${token}`;
      }

      // Prepare request options
      const requestOptions: RequestInit = {
        method,
        headers,
        credentials: 'include',
      };

      // Add body if provided
      if (body && (method === 'POST' || method === 'PUT')) {
        if (useFormData) {
          // For FormData, pass directly (browser will set correct content-type with boundary)
          requestOptions.body = body;
        } else {
          // For JSON, stringify the body
          requestOptions.body = JSON.stringify(body);
        }
      }

      // Make the API request
      const baseUrl = useLLMBackend ? this.LLM_BASE_URL : this.API_BASE_URL;
      const url = `${baseUrl}${endpoint}`;
      logger.debug(`Making ${method} request to: ${url}`);
      
      // Debug: Log headers for feedback requests
      if (endpoint.includes('feedback')) {
        logger.debug('FEEDBACK DEBUG - Headers:', headers);
        logger.debug('FEEDBACK DEBUG - Request body size:',
          requestOptions.body ? JSON.stringify(requestOptions.body).length : 0);
      }
      
      const response = await fetch(url, requestOptions);
      
      // Handle 401 Unauthorized errors - token might be expired
      if (response.status === 401) {
        logger.warn('Received 401 Unauthorized response');
        
        if (requiresAuth && retryOnAuth) {
          logger.info('Attempting to refresh token and retry request...');
          
          const originalToken = headers['Authorization']?.replace('Bearer ', '');
          
          // Force token refresh by calling refreshJwtInBackground first
          const refreshSuccess = await authService.refreshJwtInBackground();
          
          if (refreshSuccess) {
            const freshToken = await authService.getAuthToken();
            
            if (freshToken && freshToken !== originalToken) {
              // We got a new token, retry the request
              headers['Authorization'] = `Bearer ${freshToken}`;
              requestOptions.headers = headers;
              
              logger.debug('Retrying request with fresh token...');
              const retryResponse = await fetch(url, requestOptions);
              
              if (retryResponse.ok) {
                const retryData = await retryResponse.json().catch(() => null);
                logger.success('Request succeeded with refreshed token');
                return {
                  success: true,
                  data: retryData
                };
              } else {
                logger.warn('Retry request failed even with fresh token');
              }
            } else {
              logger.warn('Token refresh succeeded but no new token received');
            }
          } else {
            logger.warn('Token refresh failed');
          }
        }
        
        // Token refresh failed or retry not allowed, logout user
        logger.warn('Token refresh failed, logging out user');
        await authService.logout().catch(err => logger.error('Error during logout:', err));
        
        return {
          success: false,
          error: 'Your session has expired. Please log in again.'
        };
      }

      // Handle other HTTP errors
      if (!response.ok) {
        let errorMessage = `HTTP ${response.status}: ${response.statusText}`;
        
        try {
          const errorData = await response.json();
          errorMessage = errorData.error || errorData.message || errorMessage;
        } catch (parseError) {
          logger.debug('Could not parse error response as JSON');
        }
        
        return {
          success: false,
          error: errorMessage
        };
      }

      // Parse the successful response
      let data: any;
      try {
        data = await response.json();
      } catch (parseError) {
        logger.warn('Could not parse response as JSON, returning raw response');
        data = await response.text();
      }
      
      // Return successful response
      return {
        success: true,
        data
      };
    } catch (error) {
      logger.error('API request failed:', error);
      logger.debug('Failed URL:', `${this.API_BASE_URL}${endpoint}`);

      let errorMessage = 'Unknown error occurred';
      
      if (error instanceof Error) {
        errorMessage = error.message;
        
        // Handle network errors
        if (error.message.includes('fetch')) {
          errorMessage = 'Network error - please check your connection and server availability';
        }
      }

      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Convenience method for GET requests
   */
  public async get<T = any>(endpoint: string, requiresAuth = true, useLLMBackend = false): Promise<ApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'GET',
      requiresAuth,
      useLLMBackend
    });
  }

  /**
   * Convenience method for POST requests
   */
  public async post<T = any>(endpoint: string, body: any, requiresAuth = true, useLLMBackend = false): Promise<ApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'POST',
      body,
      requiresAuth,
      useLLMBackend
    });
  }

  /**
   * Convenience method for PUT requests
   */
  public async put<T = any>(endpoint: string, body: any, requiresAuth = true, useLLMBackend = false): Promise<ApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'PUT',
      body,
      requiresAuth,
      useLLMBackend
    });
  }

  /**
   * Convenience method for DELETE requests
   */
  public async delete<T = any>(endpoint: string, requiresAuth = true, useLLMBackend = false): Promise<ApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'DELETE',
      requiresAuth,
      useLLMBackend
    });
  }

  /**
   * Convenience method for FormData POST requests (for file uploads)
   */
  public async postFormData<T = any>(endpoint: string, formData: FormData, requiresAuth = true, useLLMBackend = false): Promise<ApiResponse<T>> {
    return this.request<T>({
      endpoint,
      method: 'POST',
      body: formData,
      requiresAuth,
      useFormData: true,
      useLLMBackend
    });
  }
}

// Export singleton instance
export const apiClient = ApiClient.getInstance();