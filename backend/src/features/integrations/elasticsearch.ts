import { logger } from '../../shared/utils/logger.js';

export interface ElasticLogsRequest {
    action: 'fetchElasticLogs' | 'fetchElasticIndices';
    deploymentUrl: string;
    indexName?: string;
    query?: string;
    kbnVersion?: string;
}

/**
 * Fetch logs from a single Elasticsearch index via Kibana Console API
 */
async function fetchLogsFromIndex(
    deploymentUrl: string,
    indexName: string,
    query?: string,
    kbnVersion?: string
): Promise<any> {
    // Construct the API URL (similar to the test code)
    const searchPath = `/${indexName}/_search${query ? `?q=${encodeURIComponent(query)}` : ''}`;
    const apiUrl = `${deploymentUrl}/api/console/proxy?path=${encodeURIComponent(searchPath)}&method=GET`;

    // Make the request with credentials: 'include' to automatically send HttpOnly cookies
    const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'accept': '*/*',
            'content-type': 'application/json',
            'kbn-version': kbnVersion || '9.3.0',
            'x-elastic-internal-origin': 'Kibana'
        },
        credentials: 'include' // Automatically includes HttpOnly cookies
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    return await response.json();
}

/**
 * Fetch logs from Elasticsearch via Kibana Console API
 * If indexName is not provided, fetches from all non-system indices
 */
async function fetchElasticLogs(config: {
    deploymentUrl: string;
    indexName?: string;
    query?: string;
    kbnVersion?: string;
}): Promise<any> {
    const { deploymentUrl, indexName, query, kbnVersion } = config;

    // If indexName is provided, fetch from that specific index
    if (indexName) {
        logger.debug(`Fetching logs from specific index: ${indexName}`);
        return await fetchLogsFromIndex(deploymentUrl, indexName, query, kbnVersion);
    }

    // If no indexName, fetch from all non-system indices
    logger.debug('No index specified, fetching from all indices');

    // First, get all available indices
    const indices = await fetchElasticIndices(deploymentUrl);
    logger.debug(`Found ${indices.length} indices to search`);

    if (indices.length === 0) {
        return {
            hits: {
                total: { value: 0 },
                hits: []
            },
            message: 'No non-system indices found'
        };
    }

    // Fetch logs from all indices in parallel
    const logPromises = indices.map(index =>
        fetchLogsFromIndex(deploymentUrl, index, query, kbnVersion)
            .catch(error => {
                logger.warn(`Failed to fetch logs from index ${index}:`, error.message);
                return {
                    _index: index,
                    _error: error.message,
                    hits: { total: { value: 0 }, hits: [] }
                };
            })
    );

    const results = await Promise.all(logPromises);

    // Combine results from all indices
    const combinedHits: any[] = [];
    let totalHits = 0;

    results.forEach((result, idx) => {
        if (result.hits && result.hits.hits) {
            // Add index name to each hit for tracking
            const hitsWithIndex = result.hits.hits.map((hit: any) => ({
                ...hit,
                _source_index: indices[idx]
            }));
            combinedHits.push(...hitsWithIndex);
            totalHits += result.hits.total?.value || result.hits.hits.length;
        }
    });

    // Sort by timestamp if available (most recent first)
    combinedHits.sort((a, b) => {
        const timeA = a._source?.['@timestamp'] || a._source?.timestamp || 0;
        const timeB = b._source?.['@timestamp'] || b._source?.timestamp || 0;
        return new Date(timeB).getTime() - new Date(timeA).getTime();
    });

    return {
        hits: {
            total: { value: totalHits },
            hits: combinedHits
        },
        _meta: {
            indices_searched: indices.length,
            indices: indices
        }
    };
}

/**
 * Fetch available indices from Elasticsearch
 */
async function fetchElasticIndices(deploymentUrl: string): Promise<string[]> {
    // Use _cat/indices API to get all indices
    const apiUrl = `${deploymentUrl}/api/console/proxy?path=${encodeURIComponent('/_cat/indices?format=json')}&method=GET`;

    // Make the request with credentials: 'include' to automatically send HttpOnly cookies
    const response = await fetch(apiUrl, {
        method: 'POST',
        headers: {
            'accept': '*/*',
            'content-type': 'application/json',
            'kbn-version': '9.3.0',
            'x-elastic-internal-origin': 'Kibana'
        },
        credentials: 'include' // Automatically includes HttpOnly cookies
    });

    if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }

    const indices = await response.json();
    // Filter out system indices (starting with .)
    return indices.filter((idx: any) => !idx.index.startsWith('.')).map((idx: any) => idx.index);
}

/**
 * Handle Elasticsearch requests from content scripts
 */
export async function handleElasticsearchRequest(
    message: ElasticLogsRequest,
    sendResponse: (response: any) => void
): Promise<void> {
    try {
        if (message.action === 'fetchElasticLogs') {
            if (!message.deploymentUrl) {
                sendResponse({
                    success: false,
                    error: 'Missing required parameter: deploymentUrl'
                });
                return;
            }

            // indexName is now optional - if not provided, fetches from all indices
            const data = await fetchElasticLogs({
                deploymentUrl: message.deploymentUrl,
                indexName: message.indexName, // Optional
                query: message.query,
                kbnVersion: message.kbnVersion
            });

            sendResponse({
                success: true,
                data: data
            });
        } else if (message.action === 'fetchElasticIndices') {
            if (!message.deploymentUrl) {
                sendResponse({
                    success: false,
                    error: 'Missing required parameter: deploymentUrl'
                });
                return;
            }

            const indices = await fetchElasticIndices(message.deploymentUrl);

            sendResponse({
                success: true,
                data: indices
            });
        }
    } catch (error: any) {
        logger.error('Elasticsearch request error:', error);
        sendResponse({
            success: false,
            error: error.message || 'Unknown error occurred'
        });
    }
}
