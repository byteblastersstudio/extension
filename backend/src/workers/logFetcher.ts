import { fetchDatadogLogs, getStoredAuthToken, getStoredRegion } from '../features/integrations/datadog.js';
import { apiClient } from '../shared/services/apiClient.js';
import { authService } from '../features/auth/authService.js';
import { logger } from '../shared/utils/logger.js';

interface LogRequestParams {
  incidentId: string;
  incidentNumber?: number;
  from: number;
  to: number;
  user?: {
    name: string;
    email: string;
    picture?: string;
  };
}

class DatadogLogFetcher {
  private isRunning = false;
  private readonly alarmName = 'datadogLogFetcherAlarm';
  private readonly intervalMinutes = 60; // 1 hour
  private readonly produceLogUrl = '/kafka/produce/log'; 
  private readonly consumeIncidentUrl = '/kafka/consume/incident'; 
  private readonly deadLetterUrl = '/kafka/produce/dead-incident'; 
  private readonly consumeDeadLetterUrl = '/kafka/consume/dead-incident'; 
  private readonly LOG_WINDOW_BEFORE = 5 * 60 * 1000; 
  private readonly LOG_WINDOW_AFTER = 60 * 1000;
  private isProcessingDeadLetters = false;

  constructor() {
    // Datadog Log Fetcher initialized
  }

  public async start() {
    // First check if authenticated
    const isAuthenticated = await authService.isAuthenticated();
    if (!isAuthenticated) {
      logger.warn('User is not authenticated. DatadogLogFetcher cannot start.');
      return;
    }

    if (this.isRunning) {
      return;
    }

    this.isRunning = true;

    // IMMEDIATE: Run first processing immediately
    this.processNextItem();

    // PERIODIC: Set up persistent Chrome alarm
    chrome.alarms.create(this.alarmName, {
      delayInMinutes: this.intervalMinutes,
      periodInMinutes: this.intervalMinutes
    });
  }

  public stop() {
    chrome.alarms.clear(this.alarmName);
    this.isRunning = false;
  }

  public async processNextItem() {
    try {
      // Check authentication first
      const isAuthenticated = await authService.isAuthenticated();
      if (!isAuthenticated) {
        logger.warn('User is not authenticated. Stopping DatadogLogFetcher.');
        this.stop();
        return;
      }

      // Try to process from the current queue (main or dead-letter)
      const incident = await this.fetchNextIncident();
      
      if (incident) {
        await this.processIncident(incident);
      }
    } catch (error: unknown) {
      logger.error('Error in processNextItem:', error);
      
      if (error instanceof Error) {
        logger.error('Error details:', {
          name: error.name,
          message: error.message
        });
      }
    }
  }

  private async fetchNextIncident(): Promise<any> {
    try {
      // Determine which API endpoint to use based on the current processing mode
      const endpoint = this.isProcessingDeadLetters ? this.consumeDeadLetterUrl : this.consumeIncidentUrl;
      const queueType = this.isProcessingDeadLetters ? 'dead-letter' : 'main';
      
      // Use apiClient for authenticated requests
      const response = await apiClient.get(endpoint);
      
      // If no incident is available, switch to the other queue
      if (!response.success) {
        // Handle 404 or other error cases
        if (response.error?.includes('not found') || response.error?.includes('empty')) {
          if (this.isProcessingDeadLetters) {
            this.isProcessingDeadLetters = false;
          } else {
            this.isProcessingDeadLetters = true;
          }
        } else {
          logger.error('Error fetching incident:', response.error);
        }
        return null;
      }
      
      const incident = response.data?.incident;
      
      return incident;
    } catch (error: unknown) {
      logger.error('Error fetching incident:', error);
      return null;
    }
  }

  private async processIncident(incident: any) {
    const startTime = Date.now();
    
    try {
      // Get current user info
      const userInfo = await authService.getUserInfo();
      
      // Merge with existing user info or use current user
      const user = incident.user || userInfo;
      
      const timeWindow = this.calculateTimeWindow(incident.createdAt);
    
      const logs = await this.fetchLogs({
        incidentId: incident.id,
        incidentNumber: incident.incidentNumber,
        from: timeWindow.from,
        to: timeWindow.to,
        user: user
      });
      
      const success = await this.sendLogsToKafka(incident.id, logs, user);
      
      if (success) {
        const processingTime = Date.now() - startTime;
      } else {
        // Only send to dead letter if we're processing from the main queue
        if (!this.isProcessingDeadLetters) {
          await this.sendToDeadLetter(incident, "Failed to send logs to Kafka");
        }
      }
    } catch (error: unknown) {
      logger.error(`Error processing logs for incident ${incident.id}:`, error);
      
      // Only send to dead letter if we're processing from the main queue
      if (!this.isProcessingDeadLetters) {
        const errorMessage = error instanceof Error ? error.message : 'Unknown error';
        await this.sendToDeadLetter(incident, `Log processing error: ${errorMessage}`);
      }
    }
  }

  private calculateTimeWindow(createdAt: string): { from: number, to: number } {
    const createdAtTimestamp = Math.floor(new Date(createdAt).getTime());
    return {
      from: createdAtTimestamp - this.LOG_WINDOW_BEFORE,
      to: createdAtTimestamp + this.LOG_WINDOW_AFTER
    };
  }

  private async fetchLogs(params: LogRequestParams): Promise<any[]> {
    try {
      const [token, region] = await Promise.all([
        getStoredAuthToken(),
        getStoredRegion()
      ]);
      
      if (!token || !region) {
        throw new Error('Auth token or region missing. Visit Datadog to authenticate.');
      }
      
      const logs = await fetchDatadogLogs(token, region, params.from, params.to);
      
      return logs || [];
    } catch (error: unknown) {
      logger.error(`Error fetching logs for incident ${params.incidentId}:`, error);
      throw error; 
    }
  }

  private async sendLogsToKafka(incidentId: string, logs: any[], user: any): Promise<boolean> {
    if (!logs.length) {
      return true;
    }
    
    try {
      const payload = {
        id: incidentId, 
        logData: logs,
        user: {
          name: user?.name || 'Unknown User',
          email: user?.email || 'unknown@example.com',
          picture: user?.picture
        }
      };
      
      // Use apiClient for authenticated requests
      const response = await apiClient.post(this.produceLogUrl, payload);
      
      if (!response.success) {
        throw new Error(response.error || 'Failed to send logs');
      }
      
      return true;
    } catch (error: unknown) {
      logger.error(`Failed to send logs for incident ${incidentId}:`, error);
      return false;
    }
  }

  private async sendToDeadLetter(incident: any, errorMessage: string): Promise<boolean> {
    try {
      const payload = {
        incident: {
          ...incident,
          errorMessage,
          failedAt: new Date().toISOString()
        }
      };
      
      // Use apiClient for authenticated requests
      const response = await apiClient.post(this.deadLetterUrl, payload);
      
      if (!response.success) {
        throw new Error(response.error || 'Failed to send to dead letter queue');
      }
      
      return true;
    } catch (error: unknown) {
      logger.error(`Failed to send incident ${incident.id} to dead letter queue:`, error);
      return false;
    }
  }

  /**
   * Get current processing statistics
   */
  public getStats(): any {
    return {
      isRunning: this.isRunning,
      isProcessingDeadLetters: this.isProcessingDeadLetters,
      intervalHours: this.intervalMinutes / 60,
      logWindowBefore: `${this.LOG_WINDOW_BEFORE / 60000} minutes`,
      logWindowAfter: `${this.LOG_WINDOW_AFTER / 60000} minutes`,
      nextRunIn: this.isRunning ? 'Next hourly run scheduled via Chrome alarm' : 'Not scheduled'
    };
  }

  /**
   * Manual trigger for testing
   */
  public async manualProcess(): Promise<void> {
    await this.processNextItem();
  }
}

export const datadogLogFetcher = new DatadogLogFetcher();