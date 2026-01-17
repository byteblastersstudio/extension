import { dataCollector } from '../../features/data-collection/dataCollector.js';
import { LLMResponse } from '../../features/data-collection/serviceInterface.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Simple Query Tester - Direct testing of LLM queries
 * Input dummy query → Process with real handlers → See results
 */

/**
 * Test any LLM query with real backend
 */
export async function testLLMQuery(llmQuery: LLMResponse): Promise<{
  success: boolean;
  executionTime: number;
  result: any;
  error?: string;
}> {
  const startTime = Date.now();
  
  try {
    logger.info('🧪 Testing LLM query:', {
      dataCollectionNeeded: llmQuery.dataCollectionNeeded,
      serviceQueries: (typeof llmQuery.answer === 'object' && llmQuery.answer?.service_queries) 
        ? llmQuery.answer.service_queries.length 
        : 0
    });
    
    // Process with real dataCollector
    const result = await dataCollector.collectDataFromLLMResponse(llmQuery);
    const executionTime = Date.now() - startTime;
    
    logger.info(`✅ Query processed in ${executionTime}ms:`, result);
    
    return {
      success: true,
      executionTime,
      result
    };
    
  } catch (error: any) {
    const executionTime = Date.now() - startTime;
    logger.error(`❌ Query failed in ${executionTime}ms:`, error);
    
    return {
      success: false,
      executionTime,
      result: null,
      error: error.message
    };
  }
}

/**
 * Quick test samples for common scenarios
 */
export const QUICK_TESTS = {
  
  /**
   * Test Datadog logs query
   */
  async datadogTest(): Promise<any> {
    const query: LLMResponse = {
      dataCollectionNeeded: true,
      answer: {
        service_queries: [{
          service_type: 'datadog',
          query_params: {
            logs: {
              query: 'ERROR OR WARN',
              time_range: {
                from: Date.now() - 60 * 60 * 1000, // 1 hour ago
                to: Date.now()
              },
              limit: 10
            }
          }
        }]
      }
    };
    
    return await testLLMQuery(query);
  },
  
  /**
   * Test Jira issues query
   */
  async jiraTest(): Promise<any> {
    const query: LLMResponse = {
      dataCollectionNeeded: true,
      answer: {
        service_queries: [{
          service_type: 'jira',
          query_params: {
            jql: {
              query: 'created >= -24h ORDER BY created DESC',
              fields: ['summary', 'status'],
              max_results: 5
            }
          }
        }]
      }
    };
    
    return await testLLMQuery(query);
  },
  
  /**
   * Test both services
   */
  async bothServicesTest(): Promise<any> {
    const query: LLMResponse = {
      dataCollectionNeeded: true,
      answer: {
        service_queries: [
          {
            service_type: 'datadog',
            query_params: {
              logs: {
                query: 'status:error',
                limit: 5
              }
            }
          },
          {
            service_type: 'jira',
            query_params: {
              jql: {
                query: 'status = Open',
                max_results: 3
              }
            }
          }
        ]
      }
    };
    
    return await testLLMQuery(query);
  },
  
  /**
   * Test no data collection
   */
  async noDataTest(): Promise<any> {
    const query: LLMResponse = {
      dataCollectionNeeded: false,
      answer: 'This is a direct response without data collection.'
    };
    
    return await testLLMQuery(query);
  }
};

/**
 * Check service availability
 */
export async function checkServices(): Promise<{
  supportedServices: string[];
  serviceStatus: Record<string, { available: boolean; message?: string }>;
}> {
  try {
    logger.info('🔍 Checking service availability...');
    
    const supportedServices = dataCollector.getSupportedServices();
    const serviceStatus = await dataCollector.getServicesStatus();
    
    logger.info('Supported services:', supportedServices);
    logger.info('Service status:', serviceStatus);
    
    return {
      supportedServices,
      serviceStatus
    };
    
  } catch (error: any) {
    logger.error('❌ Error checking services:', error);
    throw error;
  }
}

/**
 * Run quick diagnostic tests
 */
export async function runDiagnostics(): Promise<void> {
  logger.info('🚀 Running quick diagnostics...');
  
  // Check services
  try {
    const { supportedServices, serviceStatus } = await checkServices();
    
    logger.info(`📋 Found ${supportedServices.length} supported services:`);
    for (const service of supportedServices) {
      const status = serviceStatus[service];
      const icon = status?.available ? '✅' : '❌';
      const message = status?.message ? ` (${status.message})` : '';
      logger.info(`  ${icon} ${service}${message}`);
    }
    
  } catch (error) {
    logger.error('❌ Service check failed:', error);
  }
  
  // Run quick tests
  const tests = [
    { name: 'No Data Collection', test: QUICK_TESTS.noDataTest },
    { name: 'Datadog Query', test: QUICK_TESTS.datadogTest },
    { name: 'Jira Query', test: QUICK_TESTS.jiraTest },
    { name: 'Both Services', test: QUICK_TESTS.bothServicesTest }
  ];
  
  const results = [];
  
  for (const { name, test } of tests) {
    try {
      logger.info(`\n🧪 Testing ${name}...`);
      const result = await test();
      
      if (result.success) {
        logger.info(`✅ ${name}: Success (${result.executionTime}ms)`);
        if (result.result) {
          const summary = result.result.summary;
          if (summary) {
            logger.info(`   📊 ${summary.total} services, ${summary.successful} successful, ${summary.failed} failed`);
          }
        }
      } else {
        logger.error(`❌ ${name}: Failed - ${result.error}`);
      }
      
      results.push({ name, success: result.success, time: result.executionTime });
      
    } catch (error: any) {
      logger.error(`❌ ${name}: Error - ${error.message}`);
      results.push({ name, success: false, error: error.message });
    }
  }
  
  // Summary
  const passed = results.filter(r => r.success).length;
  const total = results.length;
  
  logger.info(`\n📊 Diagnostics Summary: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    logger.info('🎉 All diagnostics passed! Your handlers are working.');
  } else {
    logger.warn('⚠️ Some tests failed. Check service configurations.');
  }
}

/**
 * Parse and test query from JSON string
 */
export async function testQueryFromJSON(queryJSON: string): Promise<any> {
  try {
    const query = JSON.parse(queryJSON) as LLMResponse;
    return await testLLMQuery(query);
  } catch (error: any) {
    return {
      success: false,
      executionTime: 0,
      result: null,
      error: `JSON Parse Error: ${error.message}`
    };
  }
}

/**
 * Export for global access
 */
if (typeof globalThis !== 'undefined') {
  (globalThis as any).queryTester = {
    test: testLLMQuery,
    testJSON: testQueryFromJSON,
    quick: QUICK_TESTS,
    checkServices,
    runDiagnostics
  };
  
  logger.info('🧪 Simple Query Tester loaded! Available as "queryTester"');
  logger.info('Quick commands:');
  logger.info('  queryTester.runDiagnostics() - Run full diagnostics');
  logger.info('  queryTester.checkServices() - Check service status');
  logger.info('  queryTester.quick.datadogTest() - Test Datadog');
  logger.info('  queryTester.quick.jiraTest() - Test Jira');
  logger.info('  queryTester.test(yourQuery) - Test custom query');
}