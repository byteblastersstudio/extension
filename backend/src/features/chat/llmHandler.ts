import { dataCollector } from '../data-collection/dataCollector.js';
import { apiClient } from '../../shared/services/apiClient.js';
import { chatService, SerializedFile } from '../chat/chatService.js';
import { logger } from '../../shared/utils/logger.js';

// Interface for chatbot messages - now receives SerializedFile from frontend
export interface ChatbotMessage {
  type: string;
  chatId?: string;
  message: string;
  files?: SerializedFile[]; // Changed from File[] to SerializedFile[]
  context?: any; // Optional context data (e.g., ServiceTrax ticket details)
}

// Interface for LLM responses
interface LLMResponse {
  dataCollectionNeeded: boolean;
  answer: string | {
    service_queries: Array<{
      service_type: string;
      query_params: any;
    }>;
  };
  message_id:string;
}

// Interface for final LLM request with collected data
interface FinalLLMRequest {
  originalPrompt: string;
  collectedData: any;
}

/**
 * LLM Handler Service
 * Manages communication with LLM backend and orchestrates data collection
 */
export class LLMHandler {
  private llmEndpoint: string;
  
  constructor(llmEndpoint?: string) {
    // LLM endpoint path (will be used with apiClient base URL)
    this.llmEndpoint = llmEndpoint || '/chat';
  }

  /**
   * Handle the parsing of time range in datadog queries correctly.
   */
  private parseRelativeTime(relativeTime: string, defaultToLast24h = false): number {
    const now = Math.floor(Date.now() / 1000);

    if (relativeTime === "now") {
      return now*1000;
    }

    const regex = /^now-(\d+)([ydhms])$/;
    const match = relativeTime.match(regex);

    if (!match) {
      if (defaultToLast24h) {
        logger.warn(`Invalid time format "${relativeTime}", falling back to last 24 hours.`);
        return (now - 24 * 3600)*1000;
      }
      throw new Error(`Invalid relative time format: ${relativeTime}`);
    }

    const value = parseInt(match[1], 10);
    const unit = match[2];

    let secondsToSubtract = 0;

    switch (unit) {
      case 'y':
        secondsToSubtract = value * 31536000;
        break;
      case 'd':
        secondsToSubtract = value * 86400;
        break;
      case 'h':
        secondsToSubtract = value * 3600;
        break;
      case 'm':
        secondsToSubtract = value * 60;
        break;
      case 's':
        secondsToSubtract = value;
        break;
      default:
        if (defaultToLast24h) {
          logger.warn(`Unknown time unit: ${unit}, falling back to 24 hour ago.`);
          return (now - 3600 * 24)*1000;
        }
        throw new Error(`Unknown time unit: ${unit}`);
    }

    return (now - secondsToSubtract)*1000;
  }

  
  /**
   * Handle chatbot message with full LLM integration flow
   */
  async handleChatbotMessage(message: ChatbotMessage): Promise<{
    success: boolean;
    answer?: string | {
      service_queries: Array<{
        service_type: string;
        query_params: any;
      }>;
    };
    error?: string;
    dataCollectionNeeded?: boolean;
    collectedData?: any;
    chatId?: string;
    message_id?:string;
  }> {
    try {
      const { chatId, message: userMessage, files, context } = message;

      if (!userMessage || typeof userMessage !== 'string' || userMessage.trim() === '') {
        return {
          success: false,
          error: 'Missing or invalid message'
        };
      }

      logger.debug('Processing chatbot message:', userMessage.substring(0, 100));
      if (context) {
        logger.debug('Message includes context:', context);
      }

      // Get or create chat session
      let activeChatId: string = chatId || '';
      if (!activeChatId) {
        const ensuredChatId = await chatService.ensureActiveChat();
        if (!ensuredChatId) {
          return {
            success: false,
            error: 'Failed to create or access chat session'
          };
        }
        activeChatId = ensuredChatId;
      }

      // Convert SerializedFile[] to File[] for API requests
      const reconstructedFiles = files && files.length > 0 ? this.reconstructFiles(files) : undefined;

      // STEP 1: Send initial message to LLM backend (with FormData)
      // If context is provided (e.g., ServiceTrax ticket), send it directly
      const llmResponse = await this.sendMessageToLLM(activeChatId, userMessage, reconstructedFiles, context);
      
      // Debug: Log the actual LLM response structure
      logger.debug('LLM Response received:', {
        response: llmResponse,
        hasDataCollectionNeeded: llmResponse?.hasOwnProperty('dataCollectionNeeded'),
        dataCollectionNeeded: llmResponse?.dataCollectionNeeded,
        hasAnswer: llmResponse?.hasOwnProperty('answer'),
        answerType: typeof llmResponse?.answer
      });
      
      if (!llmResponse || typeof llmResponse !== 'object') {
        throw new Error('Invalid LLM response: expected object but got ' + typeof llmResponse);
      }
      
      if (!llmResponse.dataCollectionNeeded) {
        // LLM provided direct answer, no data collection needed
        logger.debug('LLM provided direct answer without data collection');
        
        // Ensure we have a valid answer
        if (!llmResponse.answer && llmResponse.answer !== '') {
          throw new Error('LLM response missing answer field when dataCollectionNeeded is false');
        }
        
        return {
          success: true,
          answer: String(llmResponse.answer),
          dataCollectionNeeded: false,
          chatId: activeChatId,
          message_id:llmResponse.message_id
        };
      }
      
      logger.debug('LLM requested data collection, extracting service queries...');
      
      // STEP 2: Extract service queries from LLM response
      if (!llmResponse.answer || 
          typeof llmResponse.answer === 'string' || 
          !llmResponse.answer.service_queries || 
          !Array.isArray(llmResponse.answer.service_queries)) {
        return {
          success: false,
          error: 'Invalid LLM response format: missing service_queries'
        };
      }
      
      const serviceQueries = llmResponse.answer.service_queries;
      logger.debug(`Collecting data from ${serviceQueries.length} services:`, 
        serviceQueries.map(q => q.service_type));
      
      // Update time_range fields in queries with relative times
      const now = Math.floor(Date.now() / 1000);

      const updatedQueries = serviceQueries.map(query => {
        const queryParams = query.query_params;

        if (queryParams && "time_range" in queryParams && queryParams.time_range) {
          const timeRange = queryParams.time_range;

          try {
            if (timeRange.from) {
              timeRange.from = this.parseRelativeTime(timeRange.from, true);
            } else {
              // If from missing, fallback to 24h ago
              timeRange.from = (now - 24 * 3600)*1000;
              logger.warn(`Missing 'from' in time_range for service_type ${query.service_type}, defaulting to 24h ago`);
            }
          } catch (e: any) {
            logger.error(`Error parsing 'from' time: ${e.message}. Defaulting to last 24h.`);
            timeRange.from = (now - 24 * 3600)*1000;
          }

          try {
            if (timeRange.to) {
              timeRange.to = this.parseRelativeTime(timeRange.to, true);
            } else {
              // If to missing, fallback to now
              timeRange.to = now * 1000;
              logger.warn(`Missing 'to' in time_range for service_type ${query.service_type}, defaulting to now`);
            }
          } catch (e: any) {
            logger.error(`Error parsing 'to' time: ${e.message}. Defaulting to now.`);
            timeRange.to = now * 1000;
          }
          queryParams.time_range = timeRange;
        } else {
          // No time_range field - skip processing
        }
        query.query_params = queryParams;
        logger.debug(`parsed datadog query: ${JSON.stringify(query)}`);
        return query;
      });
      
      // STEP 3: Collect data using the LLM's queries
      const collectedData = await dataCollector.collectData(updatedQueries);
      
      logger.debug('Data collection completed:', {
        total: collectedData.results.length,
        successful: collectedData.results.filter(r => r.success).length,
        failed: collectedData.results.filter(r => !r.success).length
      });
      
      // STEP 4: Merge autonomous mode context with collected data (if available)
      let finalContext: any = collectedData;

      // If original context had autonomous mode data, merge it with collected data
      if (context && context.autonomous_mode && context.page_context) {
        logger.debug('Merging autonomous mode page context with collected data');

        finalContext = {
          ...collectedData,
          autonomous_mode: true,
          page_context: context.page_context,
        };
      }

      // STEP 5: Send original message + collected context + page context back to LLM
      const finalResponse = await this.sendMessageToLLM(activeChatId, userMessage, reconstructedFiles, finalContext);

      logger.debug('LLM provided final answer with data context');
      return {
        success: true,
        ...finalResponse,
        chatId: activeChatId
      };
      
    } catch (error: any) {
      logger.error('Error in chatbot message handler:', error);
      return {
        success: false,
        error: error.message || 'Unknown error occurred'
      };
    }
  }

  /**
   * Convert SerializedFile objects received from frontend to File objects for API requests
   */
  reconstructFiles(serializedFiles: SerializedFile[]): File[] {
    return serializedFiles.map(f => {
      const uint8Array = new Uint8Array(f.buffer);
      const blob = new Blob([uint8Array], { type: f.type });
      return new File([blob], f.name, { type: f.type });
    });
  }

  
  /**
   * Send message to LLM backend using FormData
   */
  private async sendMessageToLLM(
    chatId: string,
    message: string,
    files?: File[],
    contextData?: any
  ): Promise<LLMResponse> {
    try {
      const formData = new FormData();

      // Add required fields
      formData.append('chat_id', chatId);
      formData.append('message', message);

      // is_context should be true when:
      // 1. Autonomous mode is ON and page context exists with content
      // 2. Collected data from services exists (results array)
      const hasPageContext = contextData?.autonomous_mode === true &&
                            contextData?.page_context?.content;
      const hasCollectedData = contextData?.results && Array.isArray(contextData.results) && contextData.results.length > 0;

      const isContextPresent = hasPageContext || hasCollectedData;
      formData.append('is_context', isContextPresent ? 'true' : 'false');

      // Log what determined is_context value
      logger.debug('[LLM] is_context decision:', {
        isContextPresent,
        hasPageContext,
        hasCollectedData,
        autonomousMode: contextData?.autonomous_mode,
        hasResults: !!contextData?.results
      });

      // Add context if available
      if (contextData) {
        formData.append('context', JSON.stringify(contextData));
      } else {
        formData.append('context', '');
      }
      
      // Add files if provided (FastAPI expects this field even if empty)
      if (files && files.length > 0) {
        files.forEach(file => {
          formData.append('files', file);
        });
        logger.debug(`Added ${files.length} files to request`);
      } 
      // else {
      //   // Add empty file to satisfy FastAPI File(...) requirement
      //   const emptyFile = new File([''], 'empty.txt', { type: 'text/plain' });
      //   formData.append('files', emptyFile);
      //   logger.debug('Added empty file to satisfy FastAPI requirement');
      // }
      
      // Log complete context being sent to model
      // console.log('\n🚀 SENDING TO MODEL:');
      // console.log('  📍 Endpoint:', this.llmEndpoint);
      // console.log('  🆔 Chat ID:', chatId);
      // console.log('  💬 Message:', message);
      // console.log('  📎 Files:', files?.length || 0);
      if (files && files.length > 0) {
        files.forEach((file, idx) => {
          // console.log(`    ${idx + 1}. ${file.name} (${file.type}, ${file.size} bytes)`);
        });
      }
      // console.log('  🔄 Has Context:', !!contextData);
      if (contextData) {
        // console.log('  📊 Context Data:', JSON.stringify(contextData, null, 2));
      }

      // Log FormData contents
      // console.log('\n  📦 FormData Contents:');
      // console.log('    chat_id:', chatId);
      // console.log('    message:', message);
      // console.log('    is_context:', contextData ? 'true' : 'false');
      if (contextData) {
        const contextStr = JSON.stringify(contextData);
        if (contextStr.length > 200) {
          // console.log(`    context: ${contextStr.substring(0, 200)}... (${contextStr.length} chars total)`);
        } else {
          // console.log('    context:', contextStr);
        }
      } else {
        // console.log('    context: (empty string)');
      }
      if (files && files.length > 0) {
        // console.log(`    files: ${files.length} file(s)`);
      } else {
        // console.log('    files: none');
      }
      // console.log('─'.repeat(80));

      logger.debug('Sending FormData request to LLM backend:', {
        endpoint: this.llmEndpoint,
        chatId,
        messageLength: message.length,
        hasContext: !!contextData,
        fileCount: files?.length || 0
      });

      const response = await apiClient.postFormData(this.llmEndpoint, formData, true, true);
      
      if (!response.success) {
        throw new Error(`LLM backend error: ${response.error || 'Unknown error'}`);
      }
      
      logger.debug('LLM backend response received');
      return response.data;
      
    } catch (error: any) {
      logger.error('Error communicating with LLM backend:', error);
      
      // Provide more specific error messages
      if (error.message.includes('Network') || error.message.includes('connection')) {
        throw new Error('Unable to connect to LLM backend. Please check your connection and backend configuration.');
      }
      
      throw error;
    }
  }
  
  /**
   * Update LLM endpoint
   */
  updateEndpoint(newEndpoint: string): void {
    this.llmEndpoint = newEndpoint;
    logger.debug('LLM endpoint updated:', newEndpoint);
  }
  
  /**
   * Get current endpoint
   */
  getEndpoint(): string {
    return this.llmEndpoint;
  }
  
  /**
   * Test connection to LLM backend
   */
  async testConnection(): Promise<{ connected: boolean; message: string }> {
    try {
      // Create a test chat for connection testing
      const testChatResult = await chatService.createChat({ title: 'Connection Test' });
      
      if (!testChatResult.success || !testChatResult.chatId) {
        return {
          connected: false,
          message: 'Failed to create test chat session'
        };
      }
      
      await this.sendMessageToLLM(testChatResult.chatId, 'Test connection');
      
      return {
        connected: true,
        message: 'Successfully connected to LLM backend'
      };
      
    } catch (error: any) {
      return {
        connected: false,
        message: error.message || 'Connection test failed'
      };
    }
  }
}

// Export singleton instance
export const llmHandler = new LLMHandler();