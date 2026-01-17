import { handlePagerDutyRequest } from '../features/integrations/pagerduty.js';
import { apiClient } from '../shared/services/apiClient.js';
import { authService } from '../features/auth/authService.js';
import { logger } from '../shared/utils/logger.js';

interface Incident {
  id: string;
  incidentNumber: number;
  [key: string]: any;
}

class ResolvedIncidentFetcher {
  private isRunning = false;
  private readonly alarmName = 'resolvedIncidentFetcherAlarm';
  private readonly intervalMinutes = 60; // 1 hour
  private readonly produceUrl = '/kafka/produce/resolved-incident';
  private readonly processedSetKey = 'pagerduty_processed_resolved_incidents';
  private processedIncidents: Set<number> = new Set();
  private readonly maxSetSize = 1000;
  private isStorageLoaded = false;

  constructor() {
    this.loadProcessedIncidents().then(() => {
      this.isStorageLoaded = true;
    }).catch(err => {
      logger.error('Failed to load storage:', err);
      this.isStorageLoaded = true;
    });
  }

  private async loadProcessedIncidents(): Promise<void> {
    return new Promise((resolve, reject) => {
      chrome.storage.local.get([this.processedSetKey], (result) => {
        if (result[this.processedSetKey]) {
          try {
            const storedSet = JSON.parse(result[this.processedSetKey]);
            this.processedIncidents = new Set(storedSet.map(Number)); 
            resolve();
          } catch (e) {
            logger.error('Error parsing stored resolved incident set:', e);
            this.processedIncidents = new Set();
            reject(e);
          }
        } else {
          resolve();
        }
      });
    });
  }

  private saveProcessedIncidents(): void {
    const serializedSet = JSON.stringify([...this.processedIncidents]);
    chrome.storage.local.set({ [this.processedSetKey]: serializedSet }, () => {
      // Storage saved
    });
  }

  public async start() {
    // First check if authenticated
    const isAuthenticated = await authService.isAuthenticated();
    if (!isAuthenticated) {
      logger.warn('User is not authenticated. ResolvedIncidentFetcher cannot start.');
      return;
    }

    if (this.isRunning) {
      return;
    }

    this.isRunning = true;

    // IMMEDIATE: Run first fetch immediately (with storage check)
    this.scheduleImmediateFetch();

    // PERIODIC: Set up persistent Chrome alarm
    chrome.alarms.create(this.alarmName, {
      delayInMinutes: this.intervalMinutes,
      periodInMinutes: this.intervalMinutes
    });
  }

  /**
   * Schedule immediate fetch with storage loading check
   */
  private scheduleImmediateFetch(): void {
    const maxWaitTime = 10000; // Maximum 10 seconds to wait for storage
    const checkInterval = 100; // Check every 100ms
    let waitTime = 0;

    const checkAndRun = () => {
      if (this.isStorageLoaded) {
        this.fetchAndSendResolvedIncidents();
      } else if (waitTime < maxWaitTime) {
        waitTime += checkInterval;
        setTimeout(checkAndRun, checkInterval);
      } else {
        logger.warn('Storage loading timeout - running immediate fetch anyway');
        this.fetchAndSendResolvedIncidents();
      }
    };

    // Start checking immediately
    checkAndRun();
  }

  public stop() {
    chrome.alarms.clear(this.alarmName);
    this.isRunning = false;
  }

  private filterNewIncidents(incidents: Incident[]): Incident[] {
    const newIncidents = incidents.filter(incident => {
      const isNew = !this.processedIncidents.has(incident.incidentNumber);
      return isNew;
    });

    return newIncidents;
  }

  private pruneProcessedIncidentsIfNeeded(): void {
    if (this.processedIncidents.size <= this.maxSetSize) {
      return;
    }
    
    const incidentArray = [...this.processedIncidents].sort((a, b) => b - a);   
    const newSize = Math.floor(this.maxSetSize / 2);
    this.processedIncidents = new Set(incidentArray.slice(0, newSize));
  }

  private updateProcessedIncidents(newIncidents: Incident[]): void {
    if (newIncidents.length === 0) return;
    
    newIncidents.forEach(incident => {
      this.processedIncidents.add(incident.incidentNumber);
    });
    
    this.pruneProcessedIncidentsIfNeeded();
    this.saveProcessedIncidents();
  }

  public async fetchAndSendResolvedIncidents() {
    try {
      // Check authentication first
      const isAuthenticated = await authService.isAuthenticated();
      if (!isAuthenticated) {
        logger.warn('User is not authenticated. Stopping ResolvedIncidentFetcher.');
        this.stop();
        return;
      }

      // Get user info for associating with incidents
      const userInfo = await authService.getUserInfo();
      
      const response = await new Promise<any>((resolve, reject) => {
        handlePagerDutyRequest({ action: "fetch_resolved_incidents" }, (result) => {
          if (result.success) {
            resolve(result.data);
          } else {
            reject(new Error("No response from PagerDuty request or request failed"));
          }
        });
      });

      const allIncidents: Incident[] = response.incidents || [];
      if (!allIncidents.length) {
        return;
      }

      const newIncidents = this.filterNewIncidents(allIncidents);
      
      if (!newIncidents.length) {
        return;
      }
      
      // Process incidents using apiClient with authentication
      const results = await Promise.all(
        newIncidents.map(async (incident: Incident, index: number) => {
          try {
            // Add user info to the incident data
            const enrichedIncident = {
              ...incident,
              user: userInfo
            };
            
            // Use apiClient instead of direct fetch for authenticated requests
            const response = await apiClient.post(this.produceUrl, enrichedIncident);
            
            if (!response.success) {
              throw new Error(response.error || 'Failed to send resolved incident');
            }
            
            return true;
          } catch (err) {
            logger.error(`Failed to send resolved incident ${incident.incidentNumber}:`, err);
            return false;
          }
        })
      );
      
      // Update processed incidents (only successful ones)
      const successfulIncidents = newIncidents.filter((_, index) => results[index]);
      const failedCount = newIncidents.length - successfulIncidents.length;
      
      this.updateProcessedIncidents(successfulIncidents);
      
    } catch (error: unknown) {
      logger.error('Error in fetchAndSendResolvedIncidents:', error);
      
      if (error instanceof Error) {
        logger.error('Error details:', {
          name: error.name,
          message: error.message
        });
      }
    }
  }

  /**
   * Get current processing statistics
   */
  public getStats(): any {
    return {
      isRunning: this.isRunning,
      isStorageLoaded: this.isStorageLoaded,
      processedIncidentsCount: this.processedIncidents.size,
      maxSetSize: this.maxSetSize,
      intervalHours: this.intervalMinutes / 60,
      nextRunIn: this.isRunning ? 'Next hourly run scheduled via Chrome alarm' : 'Not scheduled'
    };
  }

  /**
   * Manual trigger for testing
   */
  public async manualFetch(): Promise<void> {
    if (!this.isStorageLoaded) {
      logger.warn('Storage not loaded yet, waiting...');
      await new Promise(resolve => {
        const check = () => {
          if (this.isStorageLoaded) {
            resolve(undefined);
          } else {
            setTimeout(check, 100);
          }
        };
        check();
      });
    }
    
    await this.fetchAndSendResolvedIncidents();
  }
}

export const resolvedIncidentFetcher = new ResolvedIncidentFetcher();