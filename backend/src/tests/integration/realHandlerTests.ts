import { DatadogHandler } from '../../features/data-collection/handlers/datadogHandler.js';
import { JiraHandler } from '../../features/data-collection/handlers/jiraHandler.js';
import { dataCollector } from '../../features/data-collection/dataCollector.js';
import { ServiceQuery, LLMResponse } from '../../features/data-collection/serviceInterface.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Real Handler Tests - Test actual functionality with real imports
 * These tests use your actual handlers and dataCollector, no mocks
 */

// Real test queries for testing handlers
const REAL_TEST_QUERIES = {
  datadogQuery: {
    dataCollectionNeeded: true,
    answer: {
      service_queries: [{
        service_type: 'datadog',
        query_params: {
          logs: {
            query: 'ERROR OR WARN',
            time_range: {
              from: Date.now() - 2 * 60 * 60 * 1000, // 2 hours ago
              to: Date.now()
            },
            limit: 10,
            sort: 'desc'
          }
        }
      }]
    }
  } as LLMResponse,

  jiraQuery: {
    dataCollectionNeeded: true,
    answer: {
      service_queries: [{
        service_type: 'jira',
        query_params: {
          jql: {
            query: 'created >= -7d ORDER BY created DESC',
            fields: ['summary', 'status', 'priority'],
            max_results: 5
          }
        }
      }]
    }
  } as LLMResponse,

  bothServices: {
    dataCollectionNeeded: true,
    answer: {
      service_queries: [
        {
          service_type: 'datadog',
          query_params: {
            logs: {
              query: 'status:error',
              time_range: {
                from: Date.now() - 60 * 60 * 1000, // 1 hour ago
                to: Date.now()
              },
              limit: 5
            }
          }
        },
        {
          service_type: 'jira',
          query_params: {
            jql: {
              query: 'status in (Open, "In Progress")',
              max_results: 3
            }
          }
        }
      ]
    }
  } as LLMResponse,

  noDataCollection: {
    dataCollectionNeeded: false,
    answer: 'This is a direct response without data collection needed.'
  } as LLMResponse
};

/**
 * Test real Datadog handler functionality
 */
export async function testDatadogHandler(): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    logger.info('🧪 Testing real Datadog handler...');
    
    const datadogHandler = new DatadogHandler();
    
    // Test service type
    const serviceType = datadogHandler.getServiceType();
    if (serviceType !== 'datadog') {
      throw new Error(`Expected service type 'datadog', got '${serviceType}'`);
    }
    
    // Test query validation
    const validQuery = {
      logs: {
        query: 'ERROR',
        time_range: { from: Date.now() - 3600000, to: Date.now() },
        limit: 10
      }
    };
    
    const isValid = datadogHandler.validateQuery(validQuery);
    if (!isValid) {
      throw new Error('Valid query failed validation');
    }
    
    // Test actual query execution
    const serviceQuery: ServiceQuery = {
      service_type: 'datadog',
      query_params: validQuery
    };
    
    const result = await datadogHandler.execute(serviceQuery);
    
    logger.info('Datadog handler result:', result);
    
    // Check result structure
    if (!result || result.service_type !== 'datadog') {
      throw new Error('Invalid result structure from Datadog handler');
    }
    
    return {
      success: true,
      message: `Datadog handler test passed. Query ${result.success ? 'succeeded' : 'failed'}: ${result.error || 'OK'}`,
      data: result
    };
    
  } catch (error: any) {
    logger.error('❌ Datadog handler test error:', error);
    return {
      success: false,
      message: `Datadog handler test failed: ${error.message}`
    };
  }
}

/**
 * Test real Jira handler functionality
 */
export async function testJiraHandler(): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    logger.info('🧪 Testing real Jira handler...');
    
    const jiraHandler = new JiraHandler();
    
    // Test service type
    const serviceType = jiraHandler.getServiceType();
    if (serviceType !== 'jira') {
      throw new Error(`Expected service type 'jira', got '${serviceType}'`);
    }
    
    // Test query validation
    const validQuery = {
      primary_search: {
        jql: 'created >= -1d',
        max_results: 5
      }
    };
    
    const isValid = jiraHandler.validateQuery(validQuery);
    if (!isValid) {
      throw new Error('Valid query failed validation');
    }
    
    // Test actual query execution
    const serviceQuery: ServiceQuery = {
      service_type: 'jira',
      query_params: validQuery
    };
    
    const result = await jiraHandler.execute(serviceQuery);
    
    logger.info('Jira handler result:', result);
    
    // Check result structure
    if (!result || result.service_type !== 'jira') {
      throw new Error('Invalid result structure from Jira handler');
    }
    
    return {
      success: true,
      message: `Jira handler test passed. Query ${result.success ? 'succeeded' : 'failed'}: ${result.error || 'OK'}`,
      data: result
    };
    
  } catch (error: any) {
    logger.error('❌ Jira handler test error:', error);
    return {
      success: false,
      message: `Jira handler test failed: ${error.message}`
    };
  }
}

/**
 * Test real data collector with actual LLM queries
 */
export async function testRealDataCollection(queryName: keyof typeof REAL_TEST_QUERIES): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    logger.info(`🧪 Testing real data collection with ${queryName}...`);
    
    const llmQuery = REAL_TEST_QUERIES[queryName];
    if (!llmQuery) {
      throw new Error(`Unknown query: ${queryName}`);
    }
    
    const startTime = Date.now();
    const result = await dataCollector.collectDataFromLLMResponse(llmQuery);
    const executionTime = Date.now() - startTime;
    
    logger.info(`Data collection completed in ${executionTime}ms:`, result);
    
    if (llmQuery.dataCollectionNeeded) {
      if (result === null) {
        throw new Error('Expected data collection result but got null');
      }
      
      // Validate result structure
      if (!result.results || !Array.isArray(result.results)) {
        throw new Error('Invalid result structure: missing results array');
      }
      
      const total = result.results.length;
      const successful = result.results.filter(r => r.success).length;
      const failed = result.results.filter(r => !r.success).length;
      
      return {
        success: true,
        message: `Data collection test '${queryName}' passed. Processed ${total} services, ${successful} succeeded, ${failed} failed.`,
        data: {
          executionTime: `${executionTime}ms`,
          result: result
        }
      };
    } else {
      if (result !== null) {
        throw new Error('Expected no data collection but got result');
      }
      
      return {
        success: true,
        message: `No data collection test '${queryName}' passed.`,
        data: { executionTime: `${executionTime}ms` }
      };
    }
    
  } catch (error: any) {
    logger.error(`❌ Data collection test '${queryName}' error:`, error);
    return {
      success: false,
      message: `Data collection test '${queryName}' failed: ${error.message}`
    };
  }
}

/**
 * Test real service status functionality
 */
export async function testRealServiceStatus(): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    logger.info('🧪 Testing real service status...');
    
    // Test getSupportedServices
    const supportedServices = dataCollector.getSupportedServices();
    logger.info('Supported services:', supportedServices);
    
    if (!Array.isArray(supportedServices) || supportedServices.length === 0) {
      throw new Error('No supported services found');
    }
    
    // Test getServicesStatus
    const servicesStatus = await dataCollector.getServicesStatus();
    logger.info('Services status:', servicesStatus);
    
    if (!servicesStatus || typeof servicesStatus !== 'object') {
      throw new Error('Invalid services status response');
    }
    
    // Validate status for each supported service
    for (const serviceName of supportedServices) {
      const status = servicesStatus[serviceName];
      if (!status || typeof status.available !== 'boolean') {
        throw new Error(`Invalid status for service '${serviceName}'`);
      }
    }
    
    const availableServices = Object.entries(servicesStatus)
      .filter(([, status]) => status.available)
      .map(([name]) => name);
    
    return {
      success: true,
      message: `Service status test passed. ${supportedServices.length} services supported, ${availableServices.length} available: ${availableServices.join(', ')}`,
      data: {
        supportedServices,
        servicesStatus,
        availableServices
      }
    };
    
  } catch (error: any) {
    logger.error('❌ Service status test error:', error);
    return {
      success: false,
      message: `Service status test failed: ${error.message}`
    };
  }
}

/**
 * Test query validation functionality
 */
export async function testQueryValidation(): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    logger.info('🧪 Testing query validation...');
    
    const datadogHandler = new DatadogHandler();
    const jiraHandler = new JiraHandler();
    
    const validationTests = [
      // Valid Datadog queries
      {
        handler: datadogHandler,
        query: { logs: { query: 'ERROR', limit: 10 } },
        expected: true,
        name: 'Valid Datadog query'
      },
      // Invalid Datadog queries
      {
        handler: datadogHandler,
        query: { logs: { query: 'ERROR', limit: -1 } },
        expected: false,
        name: 'Invalid Datadog query (negative limit)'
      },
      {
        handler: datadogHandler,
        query: { invalid: 'structure' },
        expected: false,
        name: 'Invalid Datadog query (missing logs)'
      },
      // Valid Jira queries
      {
        handler: jiraHandler,
        query: { primary_search: { jql: 'created >= -1d', max_results: 5 } },
        expected: true,
        name: 'Valid Jira query'
      },
      // Invalid Jira queries
      {
        handler: jiraHandler,
        query: { primary_search: { jql: '', max_results: 5 } },
        expected: false,
        name: 'Invalid Jira query (empty JQL)'
      },
      {
        handler: jiraHandler,
        query: { invalid: 'structure' },
        expected: false,
        name: 'Invalid Jira query (missing primary_search)'
      }
    ];
    
    const results = [];
    
    for (const test of validationTests) {
      const result = test.handler.validateQuery(test.query);
      const passed = result === test.expected;
      
      results.push({
        name: test.name,
        passed,
        expected: test.expected,
        actual: result
      });
      
      if (passed) {
        logger.info(`✅ ${test.name}: PASSED`);
      } else {
        logger.error(`❌ ${test.name}: FAILED (expected ${test.expected}, got ${result})`);
      }
    }
    
    const passedTests = results.filter(r => r.passed).length;
    const totalTests = results.length;
    
    if (passedTests === totalTests) {
      return {
        success: true,
        message: `Query validation test passed. ${passedTests}/${totalTests} validations correct.`,
        data: results
      };
    } else {
      return {
        success: false,
        message: `Query validation test failed. ${passedTests}/${totalTests} validations correct.`,
        data: results
      };
    }
    
  } catch (error: any) {
    logger.error('❌ Query validation test error:', error);
    return {
      success: false,
      message: `Query validation test failed: ${error.message}`
    };
  }
}

/**
 * Run all real functionality tests
 */
export async function runAllRealTests(): Promise<void> {
  logger.info('🧪 Starting real functionality tests...');
  
  const tests = [
    { name: 'Service Status', test: () => testRealServiceStatus() },
    { name: 'Query Validation', test: () => testQueryValidation() },
    { name: 'Datadog Handler', test: () => testDatadogHandler() },
    { name: 'Jira Handler', test: () => testJiraHandler() },
    { name: 'No Data Collection', test: () => testRealDataCollection('noDataCollection') },
    { name: 'Datadog Data Collection', test: () => testRealDataCollection('datadogQuery') },
    { name: 'Jira Data Collection', test: () => testRealDataCollection('jiraQuery') },
    { name: 'Both Services Data Collection', test: () => testRealDataCollection('bothServices') }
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
  
  logger.info(`\n🏁 Real Tests Summary: ${passed}/${total} tests passed`);
  
  if (passed === total) {
    logger.info('🎉 All real functionality tests passed!');
  } else {
    logger.warn(`⚠️ ${total - passed} tests failed. Check your service configurations.`);
    
    // Show failed tests
    const failedTests = results.filter(r => !r.success);
    logger.warn('Failed tests:');
    failedTests.forEach(test => {
      logger.warn(`  • ${test.name}: ${test.message}`);
    });
  }
}

/**
 * Manual test function - run specific LLM query
 */
export async function testCustomQuery(llmQuery: LLMResponse): Promise<{ success: boolean; message: string; data?: any }> {
  try {
    logger.info('🧪 Testing custom LLM query...');
    
    const startTime = Date.now();
    const result = await dataCollector.collectDataFromLLMResponse(llmQuery);
    const executionTime = Date.now() - startTime;
    
    return {
      success: true,
      message: `Custom query test completed in ${executionTime}ms`,
      data: {
        executionTime: `${executionTime}ms`,
        result: result
      }
    };
    
  } catch (error: any) {
    logger.error('❌ Custom query test error:', error);
    return {
      success: false,
      message: `Custom query test failed: ${error.message}`
    };
  }
}

/**
 * Export for use in Chrome DevTools console
 */
if (typeof globalThis !== 'undefined') {
  (globalThis as any).realTests = {
    runAll: runAllRealTests,
    testDatadog: testDatadogHandler,
    testJira: testJiraHandler,
    testServiceStatus: testRealServiceStatus,
    testValidation: testQueryValidation,
    testDataCollection: (queryName: string) => testRealDataCollection(queryName as any),
    testCustom: testCustomQuery,
    queries: REAL_TEST_QUERIES
  };
  
  logger.info('🧪 Real Tests loaded! Available in console as "realTests"');
  logger.info('Commands:');
  logger.info('  realTests.runAll() - Run all tests');
  logger.info('  realTests.testDatadog() - Test Datadog handler');
  logger.info('  realTests.testJira() - Test Jira handler');
  logger.info('  realTests.testServiceStatus() - Test service status');
  logger.info('  realTests.testDataCollection("datadogQuery") - Test specific query');
  logger.info('  realTests.testCustom(yourQuery) - Test custom query');
}