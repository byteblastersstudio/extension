// Test page JavaScript - CSP compliant
console.log('🧪 Loading test page JavaScript...');

// Sample query
const SAMPLE_QUERY = {
    dataCollectionNeeded: true,
    answer: {
        service_queries: [
            {
                service_type: "datadog",
                query_params: {
                    logs: {
                        query: "ERROR OR WARN",
                        time_range: {
                            from: Date.now() - 3600000, // 1 hour ago
                            to: Date.now()
                        },
                        limit: 10
                    }
                }
            },
            {
                service_type: "jira",
                query_params: {
                    primary_search: {
                        jql: "created >= -24h ORDER BY created DESC",
                        fields: ["summary", "status", "priority"],
                        max_results: 5
                    }
                }
            }
        ]
    }
};

// Test query using Chrome extension messaging
async function testQuery() {
    const queryInput = document.getElementById('queryInput');
    const queryText = queryInput.value.trim();
    
    if (!queryText) {
        showResult('❌ Please enter a query first', 'error');
        return;
    }

    setLoading(true);
    showResult('🧪 Testing query...', 'info');

    try {
        const query = JSON.parse(queryText);
        
        // Send message to background script to test query
        const response = await chrome.runtime.sendMessage({
            type: 'test_llm_query',
            query: query
        });
        
        if (response.success) {
            console.log('✅ Test succeeded:', response);
            
            // Print what would be sent to LLM as context
            console.log('📊 DATA THAT WOULD BE SENT TO LLM AS CONTEXT:');
            console.log('📝 Original Prompt: (would be the user\'s actual question)');
            console.log('🔗 Collected Data Context:', response.result);
            
            // Pretty format the context data
            if (response.result && response.result.results) {
                console.log('\n📋 SERVICE DATA BREAKDOWN:');
                response.result.results.forEach((serviceResult, index) => {
                    console.log(`\n${index + 1}. ${serviceResult.service_type.toUpperCase()} SERVICE:`);
                    console.log(`   Success: ${serviceResult.success}`);
                    if (serviceResult.success && serviceResult.data) {
                        console.log(`   Data Items: ${Array.isArray(serviceResult.data) ? serviceResult.data.length : 'N/A'}`);
                        console.log('   Sample Data:', serviceResult.data);
                    } else if (serviceResult.error) {
                        console.log(`   Error: ${serviceResult.error}`);
                    }
                });
            }
            
            showResult(JSON.stringify(response, null, 2), 'success');
        } else {
            showResult(`❌ Test failed: ${response.error}`, 'error');
        }
        
    } catch (error) {
        if (error.name === 'SyntaxError') {
            showResult(`❌ Invalid JSON: ${error.message}`, 'error');
        } else {
            showResult(`❌ Test failed: ${error.message}`, 'error');
        }
    } finally {
        setLoading(false);
    }
}

// Load sample query
function loadSample() {
    document.getElementById('queryInput').value = JSON.stringify(SAMPLE_QUERY, null, 2);
    showResult('✅ Sample query loaded', 'info');
}

// Clear everything
function clearAll() {
    document.getElementById('queryInput').value = '';
    const resultsDiv = document.getElementById('results');
    resultsDiv.innerHTML = '<div class="placeholder">No results yet. Test a query above.</div>';
    resultsDiv.className = 'result-area';
}

// Check service status
async function checkStatus() {
    setLoading(true);
    showResult('🔍 Checking service status...', 'info');

    try {
        const response = await chrome.runtime.sendMessage({
            type: 'check_service_status'
        });
        
        if (response.success) {
            let statusText = `Supported Services: ${response.data.supportedServices.join(', ')}\n\n`;
            statusText += 'Service Status:\n';
            
            for (const [service, status] of Object.entries(response.data.serviceStatus)) {
                const icon = status.available ? '✅' : '❌';
                const message = status.message ? ` - ${status.message}` : '';
                statusText += `${icon} ${service}: ${status.available ? 'Available' : 'Unavailable'}${message}\n`;
            }
            
            showResult(statusText, 'info');
        } else {
            showResult(`❌ Failed to check status: ${response.error}`, 'error');
        }
        
    } catch (error) {
        showResult(`❌ Failed to check status: ${error.message}`, 'error');
    } finally {
        setLoading(false);
    }
}

// Show result in the results area
function showResult(content, type = '') {
    const resultsDiv = document.getElementById('results');
    resultsDiv.textContent = content;
    resultsDiv.className = `result-area ${type}`;
}

// Set loading state
function setLoading(loading) {
    const buttons = ['testBtn', 'sampleBtn', 'clearBtn', 'statusBtn'];
    buttons.forEach(id => {
        document.getElementById(id).disabled = loading;
    });
    
    const testBtn = document.getElementById('testBtn');
    if (loading) {
        document.body.classList.add('loading');
        testBtn.textContent = 'Testing...';
    } else {
        document.body.classList.remove('loading');
        testBtn.textContent = 'Test Query';
    }
}

// Initialize when DOM is loaded
document.addEventListener('DOMContentLoaded', function() {
    // Add event listeners
    document.getElementById('testBtn').addEventListener('click', testQuery);
    document.getElementById('sampleBtn').addEventListener('click', loadSample);
    document.getElementById('clearBtn').addEventListener('click', clearAll);
    document.getElementById('statusBtn').addEventListener('click', checkStatus);
    
    console.log('🧪 Test page ready! Event listeners attached.');
    console.log('This page sends messages to the background script to test queries');
});