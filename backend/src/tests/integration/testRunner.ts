import { runAllRealTests } from './realHandlerTests.js';
import { runDiagnostics } from './simpleQueryTester.js';
import { runAllTests as runLLMIntegrationTests } from './llmIntegrationTest.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Test Runner - Orchestrates all tests
 * Runs different test suites and provides unified results
 */

export interface TestSuite {
  name: string;
  description: string;
  runner: () => Promise<void>;
}

export const TEST_SUITES: TestSuite[] = [
  {
    name: 'diagnostics',
    description: 'Quick diagnostics - Service status and basic functionality',
    runner: runDiagnostics
  },
  {
    name: 'real-handlers', 
    description: 'Real handler tests - Tests actual dataCollector and handlers',
    runner: runAllRealTests
  },
  {
    name: 'llm-integration',
    description: 'LLM integration tests - End-to-end flow with mocked LLM',
    runner: runLLMIntegrationTests
  }
];

/**
 * Run a specific test suite
 */
export async function runTestSuite(suiteName: string): Promise<boolean> {
  const suite = TEST_SUITES.find(s => s.name === suiteName);
  
  if (!suite) {
    logger.error(`❌ Unknown test suite: ${suiteName}`);
    logger.info('Available test suites:');
    TEST_SUITES.forEach(s => {
      logger.info(`  • ${s.name}: ${s.description}`);
    });
    return false;
  }
  
  try {
    logger.info(`🚀 Running ${suite.name} test suite...`);
    logger.info(`📋 ${suite.description}`);
    logger.info('─'.repeat(50));
    
    const startTime = Date.now();
    await suite.runner();
    const endTime = Date.now();
    
    logger.info('─'.repeat(50));
    logger.info(`✅ ${suite.name} completed in ${endTime - startTime}ms`);
    return true;
    
  } catch (error: any) {
    logger.error(`❌ ${suite.name} failed:`, error.message);
    return false;
  }
}

/**
 * Run all test suites
 */
export async function runAllTestSuites(): Promise<void> {
  logger.info('🧪 Running all test suites...');
  logger.info('═'.repeat(60));
  
  const results = [];
  const startTime = Date.now();
  
  for (const suite of TEST_SUITES) {
    const success = await runTestSuite(suite.name);
    results.push({ suite: suite.name, success });
    
    if (suite !== TEST_SUITES[TEST_SUITES.length - 1]) {
      logger.info('\n' + '═'.repeat(60) + '\n');
    }
  }
  
  const endTime = Date.now();
  const totalTime = endTime - startTime;
  
  // Final summary
  logger.info('═'.repeat(60));
  logger.info('🏁 FINAL TEST SUMMARY');
  logger.info('═'.repeat(60));
  
  const passed = results.filter(r => r.success).length;
  const total = results.length;
  
  results.forEach(result => {
    const icon = result.success ? '✅' : '❌';
    const suiteName = TEST_SUITES.find(s => s.name === result.suite)?.name || result.suite;
    logger.info(`${icon} ${suiteName}`);
  });
  
  logger.info('─'.repeat(30));
  logger.info(`📊 ${passed}/${total} test suites passed`);
  logger.info(`⏱️ Total execution time: ${totalTime}ms`);
  
  if (passed === total) {
    logger.info('🎉 ALL TEST SUITES PASSED!');
    logger.info('✨ Your LLM data collection system is working correctly.');
  } else {
    logger.warn(`⚠️ ${total - passed} test suite(s) failed.`);
    logger.warn('🔧 Check the failed tests above for details.');
  }
  
  logger.info('═'.repeat(60));
}

/**
 * Interactive test selection
 */
export async function runInteractiveTests(): Promise<void> {
  logger.info('🎮 Interactive Test Runner');
  logger.info('Available test suites:');
  
  TEST_SUITES.forEach((suite, index) => {
    logger.info(`  ${index + 1}. ${suite.name}`);
    logger.info(`     ${suite.description}`);
  });
  
  logger.info(`  ${TEST_SUITES.length + 1}. all - Run all test suites`);
  logger.info('');
  logger.info('Usage in console:');
  logger.info('  testRunner.run("diagnostics")');
  logger.info('  testRunner.run("real-handlers")');
  logger.info('  testRunner.run("llm-integration")');
  logger.info('  testRunner.runAll()');
}

/**
 * Get test suite information
 */
export function getTestSuiteInfo(): TestSuite[] {
  return TEST_SUITES.map(suite => ({ ...suite }));
}

/**
 * Run specific test by name with error handling
 */
export async function run(suiteName: string): Promise<void> {
  if (suiteName === 'all') {
    await runAllTestSuites();
    return;
  }
  
  const success = await runTestSuite(suiteName);
  if (!success) {
    logger.info('\n💡 Available test suites:');
    TEST_SUITES.forEach(s => {
      logger.info(`  • ${s.name}`);
    });
  }
}

/**
 * Export for global access in console
 */
if (typeof globalThis !== 'undefined') {
  (globalThis as any).testRunner = {
    run,
    runAll: runAllTestSuites,
    suites: getTestSuiteInfo,
    interactive: runInteractiveTests
  };
  
  logger.info('🧪 Test Runner loaded! Available as "testRunner"');
  logger.info('Commands:');
  logger.info('  testRunner.run("diagnostics") - Quick diagnostics');
  logger.info('  testRunner.run("real-handlers") - Test real handlers');
  logger.info('  testRunner.run("llm-integration") - Test LLM integration');
  logger.info('  testRunner.runAll() - Run all test suites');
  logger.info('  testRunner.interactive() - Show interactive menu');
}