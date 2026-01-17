import { incidentFetcher } from '../../workers/incidentFetcher.js';
import { datadogLogFetcher } from '../../workers/logFetcher.js';
import { resolvedIncidentFetcher } from '../../workers/resolvedIncidentFetcher.js';
import { authService } from '../auth/authService.js';
import { logger } from '../../shared/utils/logger.js';

/**
 * Thread Monitor manages the lifecycle of all monitoring threads,
 * ensuring they only run when the user is authenticated and required data is available
 */
class ThreadMonitor {
  private isRunning = false;
  private readonly authCheckAlarmName = 'threadMonitorAuthCheckAlarm';
  private readonly authCheckIntervalMinutes = 30; // 30 minutes
  private isIncidentRunning = false;
  private isResolvedIncidentRunning = false;
  private isDatadogRunning = false;

  constructor() {
    logger.debug('Thread Monitor initialized');
  }

  /**
   * Start all monitoring threads if authenticated and required data is available
   */
  public async start() {
    
    const isAuthenticated = await authService.isAuthenticated();
    if (!isAuthenticated) {
      logger.debug('User is not authenticated. Thread Monitor on standby.');
      this.startAuthenticationCheck();
      return;
    }

    if (this.isRunning) return;
    this.isRunning = true;
    
    logger.debug('Starting monitoring threads based on available data');
    
    // Check data availability and start appropriate fetchers
    await this.checkAndUpdatePagerDutyFetchers();
    await this.checkAndUpdateDatadogFetcher();
    
    // Start auth check to monitor authentication status
    this.startAuthenticationCheck();
  }

  /**
   * Stop all monitoring threads
   */
  public stop() {
    if (!this.isRunning) return;
    this.isRunning = false;
    
    logger.debug('Stopping all monitoring threads');
    
    // Stop all fetchers
    this.stopPagerDutyFetchers();
    this.stopDatadogFetcher();
    
    // Stop auth check
    this.stopAuthenticationCheck();
  }

  /**
   * Check and update PagerDuty fetcher status based on available data
   */
  private async checkAndUpdatePagerDutyFetchers() {
    return new Promise<void>((resolve) => {
      chrome.storage.local.get(['orgName', 'userData'], async (result) => {
        const hasPDData = result.orgName && result.userData;
        
        if (hasPDData && this.isRunning) {
          // Start incident fetcher if not already running
          if (!this.isIncidentRunning) {
            await incidentFetcher.start();
            this.isIncidentRunning = true;
            logger.debug('Started incident fetcher');
          }
          
          // Start resolved incident fetcher if not already running
          if (!this.isResolvedIncidentRunning) {
            await resolvedIncidentFetcher.start();
            this.isResolvedIncidentRunning = true;
            logger.debug('Started resolved incident fetcher');
          }
        } else {
          this.stopPagerDutyFetchers();
        }
        resolve();
      });
    });
  }

  /**
   * Stop PagerDuty fetchers
   */
  private stopPagerDutyFetchers() {
    if (this.isIncidentRunning) {
      incidentFetcher.stop();
      this.isIncidentRunning = false;
      logger.debug('Stopped incident fetcher');
    }
    
    if (this.isResolvedIncidentRunning) {
      resolvedIncidentFetcher.stop();
      this.isResolvedIncidentRunning = false;
      logger.debug('Stopped resolved incident fetcher');
    }
  }

  /**
   * Check and update Datadog fetcher status based on available data
   */
  private async checkAndUpdateDatadogFetcher() {
    return new Promise<void>((resolve) => {
      chrome.storage.local.get(['DgauthToken', 'datadogRegion'], async (result) => {
        const hasDDData = result.DgauthToken && result.datadogRegion;
        
        if (hasDDData && this.isRunning) {
          // Start Datadog log fetcher if not already running
          if (!this.isDatadogRunning) {
            await datadogLogFetcher.start();
            this.isDatadogRunning = true;
            logger.debug('Started Datadog log fetcher');
          }
        } else {
          this.stopDatadogFetcher();
        }
        resolve();
      });
    });
  }

  /**
   * Stop Datadog fetcher
   */
  private stopDatadogFetcher() {
    if (this.isDatadogRunning) {
      datadogLogFetcher.stop();
      this.isDatadogRunning = false;
      logger.debug('Stopped Datadog log fetcher');
    }
  }

  /**
   * Start a periodic check of authentication status and data availability
   */
  private startAuthenticationCheck() {
    logger.debug('Starting authentication and data status check');
    chrome.alarms.create(this.authCheckAlarmName, {
      delayInMinutes: this.authCheckIntervalMinutes,
      periodInMinutes: this.authCheckIntervalMinutes
    });
  }

  /**
   * Handle authentication check alarm
   */
  public async handleAuthCheckAlarm() {
    const isAuthenticated = await authService.isAuthenticated();
    
    // If we're running but not authenticated, stop all threads
    if (this.isRunning && !isAuthenticated) {
      logger.warn('Authentication lost. Stopping all monitoring threads');
      this.stop();
    }
    // If we're not running but authenticated, start all threads
    else if (!this.isRunning && isAuthenticated) {
      logger.debug('User authenticated. Starting all monitoring threads');
      this.isRunning = true;
      await this.checkAndUpdatePagerDutyFetchers();
      await this.checkAndUpdateDatadogFetcher();
    } 
    // If we're running and authenticated, check data availability
    else if (this.isRunning && isAuthenticated) {
      await this.checkAndUpdatePagerDutyFetchers();
      await this.checkAndUpdateDatadogFetcher();
    }
  }

  /**
   * Stop the periodic authentication check
   */
  private stopAuthenticationCheck() {
    chrome.alarms.clear(this.authCheckAlarmName);
    logger.debug('Stopped authentication status check');
  }
}


// Singleton instance of the thread monitor
const threadMonitor = new ThreadMonitor();

/**
 * Function to start the thread monitor
 */
export function startThreadMonitor() {
  threadMonitor.start().catch(error => {
    logger.error('Failed to start thread monitor:', error);
  });
}

/**
 * Function to stop the thread monitor
 */
export function stopThreadMonitor() {
  threadMonitor.stop();

}

/**
 * Function to handle auth check alarm from background script
 */
export function handleThreadMonitorAuthCheck() {
  threadMonitor.handleAuthCheckAlarm().catch(error => {
    logger.error('Failed to handle thread monitor auth check:', error);
  });

}