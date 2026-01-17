import {
    CloudWatchLogsClient,
    DescribeLogGroupsCommand,
    FilterLogEventsCommand,
    DescribeLogGroupsCommandOutput,
    FilterLogEventsCommandOutput
} from "@aws-sdk/client-cloudwatch-logs";
import { logger } from '../../shared/utils/logger.js';

// Define AWS credentials and log event types
interface AwsCredentials {
    awsAccessKey: string;
    awsSecretKey: string;
    awsRegion: string;
}

interface LogEvent {
    logGroupName: string;
    timestamp: string;
    message: string;
    logStreamName: string;
    requestid: string;
}

// Utility function to fetch storage data as a Promise
export function getStorage(keys: string[]): Promise<Record<string, any>> {
    return new Promise((resolve) => chrome.storage.local.get(keys, resolve));
}

// Fetch all log groups with pagination
export async function fetchLogGroups(client: CloudWatchLogsClient): Promise<string[]> {
    let logGroups: string[] = [];
    let nextToken: string | undefined = undefined;

    do {
        const response: DescribeLogGroupsCommandOutput = await client.send(
            new DescribeLogGroupsCommand({ nextToken })
        );
        logGroups.push(...(response.logGroups?.map(group => group.logGroupName!) || []));
        nextToken = response.nextToken;
    } while (nextToken);

    return logGroups;
}

// Fetch logs for a given log group within a time range and filter for errors
export async function fetchLogsForGroup(
    client: CloudWatchLogsClient,
    logGroupName: string,
    startTime: number,
    endTime: number
): Promise<LogEvent[]> {
    let logs: LogEvent[] = [];
    let nextToken: string | undefined = undefined;

    do {
        const params = {
            logGroupName,
            startTime,
            endTime,
            limit: 40, // Adjust as needed
            nextToken
        };

        try {
            const response: FilterLogEventsCommandOutput = await client.send(
                new FilterLogEventsCommand(params)
            );

            // Filter logs that contain "ERROR" in the message
            const errorLogs = response.events?.filter(log => log.message?.includes("ERROR")) || [];

            logs.push(
                ...errorLogs.map(log => {
                    const { requestid, errorMessage } = extractErrorDetails(log.message!);

                    return {
                        logGroupName,
                        logStreamName: log.logStreamName!,
                        timestamp: new Date(log.timestamp!).toISOString(),
                        requestid,  // Explicitly added requestid here
                        message: errorMessage
                    };
                })
            );

            nextToken = response.nextToken;
        } catch (error) {
            logger.error(`Error fetching logs for ${logGroupName}:`, error);
            break;
        }
    } while (nextToken);

    return logs;
}

// Helper function to extract request ID and error message
function extractErrorDetails(rawMessage: string): { requestid: string; errorMessage: string } {
    let requestid = "Unknown"; // Default value
    let errorMessage = rawMessage.trim();

    try {
        // Extract request ID (assuming format: timestamp \t requestId \t ERROR \t {JSON})
        const parts = rawMessage.split("\t");
        if (parts.length >= 4) {
            requestid = parts[1]; // Second element should be the request ID
        }

        // Extract JSON from message if available
        const jsonMatch = rawMessage.match(/\{.*\}/);
        if (jsonMatch) {
            const parsed = JSON.parse(jsonMatch[0]);
            errorMessage = JSON.stringify(parsed, null, 2); // Pretty-print JSON
        }
    } catch (error) {
        logger.error('Error parsing log message:', error);
    }

    return { requestid, errorMessage };
}

// Initialize AWS CloudWatch Logs Client
export function initializeAwsClient(accessKey: string, secretKey: string, region: string): CloudWatchLogsClient {
    return new CloudWatchLogsClient({
        region,
        credentials: {
            accessKeyId: accessKey,
            secretAccessKey: secretKey
        }
    });
}
