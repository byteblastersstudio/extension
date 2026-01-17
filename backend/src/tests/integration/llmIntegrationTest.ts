import { llmHandler } from '../../features/chat/llmHandler.js';
import { dataCollector } from '../../features/data-collection/dataCollector.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Test suite for LLM integration with mock responses
 * This file tests the end-to-end flow without requiring actual LLM backend
 */

// Mock LLM responses for testing
const mockLLMResponses = {
  // Response that doesn't need data collection
  directResponse: {
    dataCollectionNeeded: false,
    answer: "JWT (JSON Web Token) is a compact, URL-safe means of representing claims to be transferred between two parties. It consists of three parts: header, payload, and signature."
  },
  
  // Response that needs data collection
  dataCollectionResponse: {
    dataCollectionNeeded: true,
    answer: {
      service_queries: [
        {
          service_type: "datadog",
          query_params: {
            logs: {
              query: "service:user-service AND status:error",
              time_range: {
                from: Date.now() - 24 * 60 * 60 * 1000, // 24 hours ago
                to: Date.now()
              },
              limit: 50,
              sort: "desc"
            }
          }
        },
        {
          service_type: "jira",
          query_params: {
            jql: {
              query: "project = INFRA AND status in (Open, \"In Progress\") AND summary ~ \"database\"",
              fields: ["summary", "status", "priority", "created"],
              max_results: 25
            }
          }
        }
      ]
    }
  },
  
  // Final response after data collection
  finalResponse: {
    dataCollectionNeeded: false,
    answer: "Based on the collected data, I found 15 error logs in DataDog showing database connection timeouts for user-service, and 3 open Jira tickets related to database issues. The most recent incident shows connection pool exhaustion. I recommend checking your database connection pool configuration and monitoring query performance."
  }
};

/**
 * Test direct LLM response (no data collection needed)
 */
export async function testDirectResponse(): Promise<{ success: boolean; message: string }> {
  try {
    logger.info('Testing direct LLM response...');
    
    // Mock the LLM handler's backend call
    const originalSendMethod = (llmHandler as any).sendMessageToLLM;
    (llmHandler as any).sendMessageToLLM = async (_chatId: string, message: string, _files?: File[], contextData?: any) => {
      if (message && !contextData) {
        return mockLLMResponses.directResponse;
      }
      throw new Error('Unexpected parameters in test');
    };
    
    const result = await llmHandler.handleChatbotMessage({
      type: 'chatbot_message',
      message: 'What is JWT?'
    });
    
    // Restore original method
    (llmHandler as any).sendMessageToLLM = originalSendMethod;
    
    if (result.success && result.answer && !result.dataCollectionNeeded) {
      logger.info('✅ Direct response test passed');
      return { success: true, message: 'Direct response test successful' };
    } else {
      logger.error('❌ Direct response test failed:', result);
      return { success: false, message: 'Direct response test failed' };
    }
    
  } catch (error: any) {
    logger.error('❌ Direct response test error:', error);
    return { success: false, message: `Test error: ${error.message}` };
  }
}

/**
 * Test data collection flow
 */
export async function testDataCollectionFlow(): Promise<{ success: boolean; message: string }> {
  try {
    logger.info('Testing data collection flow...');
    
    let callCount = 0;
    const originalSendMethod = (llmHandler as any).sendMessageToLLM;
    
    (llmHandler as any).sendMessageToLLM = async (_chatId: string, message: string, _files?: File[], contextData?: any) => {
      callCount++;
      
      if (callCount === 1 && message && !contextData) {
        // First call - return data collection request
        return mockLLMResponses.dataCollectionResponse;
      } else if (callCount === 2 && message && contextData) {
        // Second call - return final response
        return mockLLMResponses.finalResponse;
      }
      
      throw new Error(`Unexpected parameters in test call ${callCount}`);
    };
    
    const result = await llmHandler.handleChatbotMessage({
      type: 'chatbot_message',
      message: 'Show me recent database errors'
    });
    
    // Restore original method
    (llmHandler as any).sendMessageToLLM = originalSendMethod;
    
    if (result.success && result.answer && result.dataCollectionNeeded && result.collectedData) {
      logger.info('✅ Data collection flow test passed');
      return { success: true, message: 'Data collection flow test successful' };
    } else {
      logger.error('❌ Data collection flow test failed:', result);
      return { success: false, message: 'Data collection flow test failed' };
    }
    
  } catch (error: any) {
    logger.error('❌ Data collection flow test error:', error);
    return { success: false, message: `Test error: ${error.message}` };
  }
}

/**
 * Test service status
 */
export async function testServiceStatus(): Promise<{ success: boolean; message: string }> {
  try {
    logger.info('Testing service status...');
    
    const services = dataCollector.getSupportedServices();
    const status = await dataCollector.getServicesStatus();
    
    logger.info('Supported services:', services);
    logger.info('Services status:', status);
    
    if (services.length >= 2 && services.includes('datadog') && services.includes('jira')) {
      logger.info('✅ Service status test passed');
      return { 
        success: true, 
        message: `Service status test successful. Found ${services.length} services: ${services.join(', ')}` 
      };
    } else {
      logger.error('❌ Service status test failed: missing expected services');
      return { success: false, message: 'Service status test failed: missing expected services' };
    }
    
  } catch (error: any) {
    logger.error('❌ Service status test error:', error);
    return { success: false, message: `Test error: ${error.message}` };
  }
}

/**
 * Run all tests
 */
export async function runAllTests(): Promise<void> {
  logger.info('🧪 Starting LLM integration tests...');
  
  const tests = [
    { name: 'Direct Response', test: testDirectResponse },
    { name: 'Data Collection Flow', test: testDataCollectionFlow },
    { name: 'Service Status', test: testServiceStatus }
  ];
  
  const results = [];
  
  for (const { name, test } of tests) {
    logger.info(`\n--- Running ${name} Test ---`);
    const result = await test();
    results.push({ name, ...result });
    
    if (result.success) {
      logger.info(`✅ ${name}: ${result.message}`);
    } else {
      logger.error(`❌ ${name}: ${result.message}`);
    }
  }
  
  // Summary
  const passed = results.filter(r => r.success).length;
  const total = results.length;
  
  logger.info(`\n🏁 Test Summary: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    logger.info('🎉 All tests passed! LLM integration is working correctly.');
  } else {
    logger.warn('⚠️ Some tests failed. Please check the implementation.');
  }
}

/**
 * Export for use in Chrome DevTools console
 */
if (typeof globalThis !== 'undefined') {
  (globalThis as any).llmTests = {
    runAll: runAllTests,
    testDirect: testDirectResponse,
    testDataCollection: testDataCollectionFlow,
    testServiceStatus: testServiceStatus
  };
}