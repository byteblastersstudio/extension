// services/historyService.ts - Hourly service tracking with Chrome shutdown detection
import { apiClient } from '../../shared/services/apiClient.js';
import { authService } from '../auth/authService.js';
import { getServiceByUrl } from '../../shared/config/services.js';
import { logger } from '../../shared/utils/logger.js';

interface SimpleHistoryItem {
  url: string;
  title?: string;
  visitTime: number;
  visitCount: number;
  domain: string;
  urlHash: string;
}

interface ServiceUsagePayload {
  serviceName: string;
  serviceUrl: string;
  visitCount: number;
}

interface ProcessedTracker {
  lastCollection: number;
  lastSuccessfulCollection: number;
  processedHashes: Set<string>;
  totalProcessedItems: number;
  chromeShutdownDetected: boolean;
}

export class HistoryService {
  private static instance: HistoryService;
  private collecting = false;
  
  // Collection settings
  private readonly COLLECTION_INTERVAL_HOURS = 1;
  private readonly MAX_GAP_DAYS = 7; // Maximum gap to fill when Chrome was closed
  private readonly SHUTDOWN_DETECTION_HOURS = 4; // Detect shutdown if gap > 4 hours

  private processedTracker: ProcessedTracker = {
    lastCollection: 0,
    lastSuccessfulCollection: 0,
    processedHashes: new Set(),
    totalProcessedItems: 0,
    chromeShutdownDetected: false
  };

  static getInstance(): HistoryService {
    if (!this.instance) {
      this.instance = new HistoryService();
    }
    return this.instance;
  }

  async initialize(): Promise<void> {
    await this.loadProcessedTracker();
    
    // Detect if Chrome was closed for extended period
    const now = Date.now();
    const hoursSinceLastSuccess = (now - this.processedTracker.lastSuccessfulCollection) / (60 * 60 * 1000);
    
    if (hoursSinceLastSuccess > this.SHUTDOWN_DETECTION_HOURS) {
      this.processedTracker.chromeShutdownDetected = true;
      logger.debug(`Chrome shutdown detected: ${Math.floor(hoursSinceLastSuccess)} hours gap`);
    }
  }

  async collectAndSendHistory(): Promise<any> {
    if (this.collecting) {
      throw new Error('History collection already in progress');
    }

    try {
      this.collecting = true;
      await this.initialize();

      if (!await this.waitForHistoryApi()) {
        throw new Error('Chrome History API not available');
      }

      const userInfo = await authService.getUserInfo();
      if (!userInfo) {
        throw new Error('User not authenticated');
      }

      // Determine collection strategy
      const strategy = this.determineCollectionStrategy();
      logger.info(`Collection strategy: ${strategy.type} - ${strategy.description}`);

      let result;
      switch (strategy.type) {
        case 'initial':
          result = await this.performInitialCollection(strategy);
          break;
        case 'gap-fill':
          result = await this.performGapFillCollection(strategy);
          break;
        case 'normal':
          result = await this.performNormalCollection();
          break;
        case 'none':
        default:
          return { 
            totalItems: 0, 
            servicesTracked: 0, 
            collectionType: 'skipped',
            message: strategy.description
          };
      }

      // Update successful collection timestamp
      this.processedTracker.lastSuccessfulCollection = Date.now();
      this.processedTracker.chromeShutdownDetected = false;
      await this.saveProcessedTracker();

      return result;

    } finally {
      this.collecting = false;
    }
  }

  /**
   * Determine what type of collection is needed
   */
  private determineCollectionStrategy(): { type: string, description: string, startTime?: number, endTime?: number } {
    const now = Date.now();
    const hoursSinceLastCollection = (now - this.processedTracker.lastCollection) / (60 * 60 * 1000);
    const hoursSinceLastSuccess = (now - this.processedTracker.lastSuccessfulCollection) / (60 * 60 * 1000);

    // First time ever - collect 90 days of history
    if (this.processedTracker.lastSuccessfulCollection === 0) {
      const startTime = now - (90 * 24 * 60 * 60 * 1000); // 90 days back
      return {
        type: 'initial',
        description: 'Initial collection (last 90 days)',
        startTime,
        endTime: now
      };
    }

    // Big gap detected (Chrome shutdown)
    if (hoursSinceLastSuccess > this.SHUTDOWN_DETECTION_HOURS) {
      const maxGapHours = this.MAX_GAP_DAYS * 24;
      
      if (hoursSinceLastSuccess > maxGapHours) {
        // Gap too large, limit to max gap period
        return {
          type: 'gap-fill',
          description: `Large gap detected (${Math.floor(hoursSinceLastSuccess / 24)} days), filling last ${this.MAX_GAP_DAYS} days`,
          startTime: now - (maxGapHours * 60 * 60 * 1000),
          endTime: now
        };
      } else {
        // Fill the exact gap
        return {
          type: 'gap-fill',
          description: `Gap detected (${Math.floor(hoursSinceLastSuccess)} hours), filling missed period`,
          startTime: this.processedTracker.lastSuccessfulCollection,
          endTime: now
        };
      }
    }

    // Normal hourly collection
    if (hoursSinceLastCollection >= this.COLLECTION_INTERVAL_HOURS) {
      return {
        type: 'normal',
        description: `Normal hourly collection`,
        startTime: this.processedTracker.lastCollection || (now - (this.COLLECTION_INTERVAL_HOURS * 60 * 60 * 1000)),
        endTime: now
      };
    }

    // No collection needed
    return {
      type: 'none',
      description: 'No collection needed at this time'
    };
  }

  /**
   * Initial collection: Collect 90 days of history on first run
   */
  private async performInitialCollection(strategy: any): Promise<any> {
    const { startTime, endTime } = strategy;

    logger.info(`Initial collection: 90 days (${new Date(startTime).toLocaleString()} to ${new Date(endTime).toLocaleString()})`);
    
    const historyItems = await this.getBrowserHistory(startTime, endTime);
    logger.info(`Found ${historyItems.length} items in 90-day initial collection`);

    if (historyItems.length === 0) {
      this.processedTracker.lastCollection = Date.now();
      await this.saveProcessedTracker();
      return { totalItems: 0, servicesTracked: 0, collectionType: 'initial-empty' };
    }

    // Convert and process all items (no deduplication on first run)
    const simpleItems = await this.convertToSimpleFormat(historyItems);
    logger.debug(`Converted ${simpleItems.length} items to simple format`);

    // Track service usage
    const serviceCount = await this.trackServiceUsage(simpleItems);

    // Update tracking with all processed items
    this.processedTracker.lastCollection = Date.now();
    this.processedTracker.totalProcessedItems += simpleItems.length;
    simpleItems.forEach(item => this.processedTracker.processedHashes.add(item.urlHash));
    
    await this.saveProcessedTracker();

    return { 
      totalItems: simpleItems.length, 
      servicesTracked: serviceCount, 
      collectionType: 'initial' 
    };
  }

  /**
   * Gap-fill collection: Fill missing history from Chrome closure period
   */
  private async performGapFillCollection(strategy: any): Promise<any> {
    const { startTime, endTime } = strategy;

    logger.info(`Gap-fill: ${new Date(startTime).toLocaleString()} to ${new Date(endTime).toLocaleString()}`);
    
    const historyItems = await this.getBrowserHistory(startTime, endTime);
    logger.info(`Found ${historyItems.length} items in gap-fill period`);

    if (historyItems.length === 0) {
      this.processedTracker.lastCollection = Date.now();
      await this.saveProcessedTracker();
      return { totalItems: 0, servicesTracked: 0, collectionType: 'gap-fill-empty' };
    }

    // Convert and deduplicate
    const simpleItems = await this.convertToSimpleFormat(historyItems);
    const newItems = this.deduplicateItems(simpleItems);
    
    logger.info(`Gap-fill after deduplication: ${newItems.length} new items`);

    if (newItems.length === 0) {
      this.processedTracker.lastCollection = Date.now();
      await this.saveProcessedTracker();
      return { totalItems: simpleItems.length, servicesTracked: 0, collectionType: 'gap-fill-duplicate' };
    }

    // Track service usage only
    const serviceCount = await this.trackServiceUsage(newItems);

    // Update tracking
    this.processedTracker.lastCollection = Date.now();
    this.processedTracker.totalProcessedItems += newItems.length;
    newItems.forEach(item => this.processedTracker.processedHashes.add(item.urlHash));
    
    await this.saveProcessedTracker();

    return { 
      totalItems: newItems.length, 
      servicesTracked: serviceCount, 
      collectionType: 'gap-fill' 
    };
  }

  /**
   * Normal hourly collection
   */
  private async performNormalCollection(): Promise<any> {
    const now = Date.now();
    const startTime = this.processedTracker.lastCollection || (now - (this.COLLECTION_INTERVAL_HOURS * 60 * 60 * 1000));
    const endTime = now;

    logger.info(`Normal collection: last hour (${new Date(startTime).toLocaleString()} to ${new Date(endTime).toLocaleString()})`);
    const historyItems = await this.getBrowserHistory(startTime, endTime);
    logger.debug(`Found ${historyItems.length} total history items`);
    
    if (historyItems.length === 0) {
      logger.debug(`No history items found for time range`);
      this.processedTracker.lastCollection = now;
      await this.saveProcessedTracker();
      return { totalItems: 0, servicesTracked: 0, collectionType: 'normal-empty' };
    }

    const simpleItems = await this.convertToSimpleFormat(historyItems);
    const newItems = this.deduplicateItems(simpleItems);
    
    if (newItems.length === 0) {
      this.processedTracker.lastCollection = now;
      await this.saveProcessedTracker();
      return { totalItems: simpleItems.length, servicesTracked: 0, collectionType: 'normal-duplicate' };
    }

    // Track service usage only
    const serviceCount = await this.trackServiceUsage(newItems);

    this.processedTracker.lastCollection = now;
    this.processedTracker.totalProcessedItems += newItems.length;
    newItems.forEach(item => this.processedTracker.processedHashes.add(item.urlHash));
    
    await this.saveProcessedTracker();

    return { 
      totalItems: newItems.length, 
      servicesTracked: serviceCount, 
      collectionType: 'normal' 
    };
  }

  async isCollectionNeeded(): Promise<boolean> {
    try {
      if (!this.isHistoryApiAvailable()) {
        return false;
      }

      await this.initialize();
      const strategy = this.determineCollectionStrategy();
      
      return strategy.type !== 'none';

    } catch (error) {
      logger.error('Error checking if collection is needed:', error);
      return false;
    }
  }

  async getProcessingStats(): Promise<any> {
    await this.initialize();
    const now = Date.now();
    const hoursSinceLastSuccess = this.processedTracker.lastSuccessfulCollection ? 
      (now - this.processedTracker.lastSuccessfulCollection) / (60 * 60 * 1000) : null;

    return {
      lastCollection: this.processedTracker.lastCollection ? 
        new Date(this.processedTracker.lastCollection).toLocaleString() : 'Never',
      lastSuccessfulCollection: this.processedTracker.lastSuccessfulCollection ? 
        new Date(this.processedTracker.lastSuccessfulCollection).toLocaleString() : 'Never',
      hoursSinceLastSuccess: hoursSinceLastSuccess ? Math.floor(hoursSinceLastSuccess) : null,
      totalProcessedItems: this.processedTracker.totalProcessedItems,
      uniqueItemsTracked: this.processedTracker.processedHashes.size,
      gapDetected: this.processedTracker.chromeShutdownDetected,
      nextCollectionStrategy: this.determineCollectionStrategy(),
      collectionIntervalHours: this.COLLECTION_INTERVAL_HOURS
    };
  }

  private isHistoryApiAvailable(): boolean {
    try {
      if (typeof chrome === 'undefined') return false;
      if (!chrome.history) return false;
      if (typeof chrome.history.search !== 'function') return false;
      return true;
    } catch (error) {
      return false;
    }
  }

  private async waitForHistoryApi(maxWaitTime: number = 10000): Promise<boolean> {
    const startTime = Date.now();
    while (Date.now() - startTime < maxWaitTime) {
      if (this.isHistoryApiAvailable()) return true;
      await this.delay(100);
    }
    return false;
  }

  private deduplicateItems(items: SimpleHistoryItem[]): SimpleHistoryItem[] {
    return items.filter(item => !this.processedTracker.processedHashes.has(item.urlHash));
  }

  private async getBrowserHistory(startTime: number, endTime: number): Promise<chrome.history.HistoryItem[]> {
    return new Promise((resolve, reject) => {
      if (!this.isHistoryApiAvailable()) {
        logger.error('Chrome History API not available');
        reject(new Error('Chrome History API not available'));
        return;
      }

      try {
        logger.debug(`Calling chrome.history.search with:`, {
          startTime: startTime,
          endTime: endTime,
          startTimeReadable: new Date(startTime).toLocaleString(),
          endTimeReadable: new Date(endTime).toLocaleString(),
          text: '',
          maxResults: 0
        });

        chrome.history.search({ text: '', startTime, endTime, maxResults: 0 }, (results) => {
          if (chrome.runtime.lastError) {
            logger.error('Chrome history search error:', chrome.runtime.lastError.message);
            reject(new Error(chrome.runtime.lastError.message));
          } else {
            logger.debug(`Chrome history search returned ${(results || []).length} items`);
            
            // If no results with time constraints, try without time constraints as fallback
            if (!results || results.length === 0) {
              logger.debug('No items in time range, trying search without time constraints...');
              chrome.history.search({ text: '', maxResults: 10 }, (fallbackResults) => {
                if (chrome.runtime.lastError) {
                  logger.error('Fallback history search error:', chrome.runtime.lastError.message);
                  resolve([]);
                } else {
                  logger.debug(`Fallback search found ${(fallbackResults || []).length} total history items`);
                  if (fallbackResults && fallbackResults.length > 0) {
                    logger.debug('Recent history sample:', fallbackResults.slice(0, 3).map(item => ({
                      url: item.url,
                      title: item.title,
                      lastVisitTime: item.lastVisitTime ? new Date(item.lastVisitTime).toLocaleString() : 'unknown',
                      visitCount: item.visitCount
                    })));
                  }
                  // Still return empty array for time-constrained search, but we got debug info
                  resolve([]);
                }
              });
            } else {
              if (results.length > 0) {
                logger.debug('Sample history items:', results.slice(0, 3).map(item => ({
                  url: item.url,
                  title: item.title,
                  lastVisitTime: item.lastVisitTime ? new Date(item.lastVisitTime).toLocaleString() : 'unknown',
                  visitCount: item.visitCount
                })));
              }
              resolve(results);
            }
          }
        });
      } catch (error) {
        logger.error('Exception calling chrome.history.search:', error);
        reject(new Error('Failed to call chrome.history.search'));
      }
    });
  }

  private async convertToSimpleFormat(items: chrome.history.HistoryItem[]): Promise<SimpleHistoryItem[]> {
    const simpleItems: SimpleHistoryItem[] = [];
    for (const item of items) {
      if (!item.url || !item.lastVisitTime) continue;
      try {
        const url = new URL(item.url);
        const urlHash = await this.createSimpleHash(item.url + ':' + item.lastVisitTime);
        simpleItems.push({
          url: item.url,
          title: item.title || undefined,
          visitTime: item.lastVisitTime,
          visitCount: item.visitCount || 1,
          domain: url.hostname.toLowerCase(),
          urlHash
        });
      } catch (error) {
        continue;
      }
    }
    return simpleItems;
  }

  private async createSimpleHash(data: string): Promise<string> {
    try {
      const encoder = new TextEncoder();
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
      return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
      return btoa(data).replace(/[^a-zA-Z0-9]/g, '').substring(0, 32);
    }
  }

  private async loadProcessedTracker(): Promise<void> {
    try {
      const saved = await this.getStorageItem('processedTracker');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.processedTracker = {
          lastCollection: parsed.lastCollection || 0,
          lastSuccessfulCollection: parsed.lastSuccessfulCollection || 0,
          processedHashes: new Set(parsed.processedHashes || []),
          totalProcessedItems: parsed.totalProcessedItems || 0,
          chromeShutdownDetected: false
        };
      }
    } catch (error) {
      logger.error('Error loading processed tracker:', error);
    }
  }

  private async saveProcessedTracker(): Promise<void> {
    try {
      const toSave = {
        lastCollection: this.processedTracker.lastCollection,
        lastSuccessfulCollection: this.processedTracker.lastSuccessfulCollection,
        processedHashes: Array.from(this.processedTracker.processedHashes),
        totalProcessedItems: this.processedTracker.totalProcessedItems
      };
      await this.setStorageItem('processedTracker', JSON.stringify(toSave));
    } catch (error) {
      logger.error('Error saving processed tracker:', error);
    }
  }

  async resetProcessedData(): Promise<void> {
    this.processedTracker = {
      lastCollection: 0,
      lastSuccessfulCollection: 0,
      processedHashes: new Set(),
      totalProcessedItems: 0,
      chromeShutdownDetected: false
    };
    await this.saveProcessedTracker();
    logger.info('Reset complete. Next collection will start fresh.');
  }

  async getLastStats(): Promise<any> {
    try {
      const statsJson = await this.getStorageItem('lastHistoryStats');
      return statsJson ? JSON.parse(statsJson) : null;
    } catch { return null; }
  }

  async storeStats(stats: any): Promise<void> {
    try {
      await this.setStorageItem('lastHistoryStats', JSON.stringify(stats));
    } catch (error) {
      logger.error('Error storing stats:', error);
    }
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  private async getStorageItem(key: string): Promise<string | null> {
    return new Promise((resolve) => {
      if (!chrome.storage?.local) { resolve(null); return; }
      chrome.storage.local.get([key], (result) => resolve(result[key] || null));
    });
  }

  private async setStorageItem(key: string, value: string): Promise<void> {
    return new Promise((resolve) => {
      if (!chrome.storage?.local) { resolve(); return; }
      chrome.storage.local.set({ [key]: value }, resolve);
    });
  }

  /**
   * Track service usage from history items
   */
  private async trackServiceUsage(items: SimpleHistoryItem[]): Promise<number> {
    try {
      logger.debug(`Processing ${items.length} history items for service tracking`);
      const serviceUsageMap = new Map<string, ServiceUsagePayload>();

      // Group items by service
      for (const item of items) {
        logger.debug(`Checking URL: ${item.url}`);
        const service = getServiceByUrl(item.url);
        if (service) {
          logger.debug(`Matched service: ${service.name} for URL: ${item.url}`);
          const key = `${service.name}-${service.url}`;
          
          if (serviceUsageMap.has(key)) {
            const existing = serviceUsageMap.get(key)!;
            existing.visitCount = Math.max(existing.visitCount, item.visitCount);
            logger.debug(`Updated visit count for ${service.name}: ${existing.visitCount}`);
          } else {
            serviceUsageMap.set(key, {
              serviceName: service.name,
              serviceUrl: service.url,
              visitCount: item.visitCount
            });
            logger.debug(`Added new service tracking: ${service.name} (${item.visitCount} visits)`);
          }
        } else {
          logger.debug(`No service match for URL: ${item.url}`);
        }
      }

      // Send service usage data to API
      const serviceUsages = Array.from(serviceUsageMap.values());
      
      for (const serviceUsage of serviceUsages) {
        try {
          logger.info(`Tracking service usage: ${serviceUsage.serviceName} (${serviceUsage.visitCount} visits)`);
          const response = await apiClient.post('/api/v1/service-usage/track', serviceUsage);
          if (response.success) {
            logger.success(`Successfully tracked ${serviceUsage.serviceName}`);
          } else {
            logger.error(`Failed to track ${serviceUsage.serviceName}:`, response.error);
          }
        } catch (error) {
          logger.error(`Exception tracking ${serviceUsage.serviceName}:`, error);
        }
      }

      if (serviceUsages.length > 0) {
        logger.info(`Tracked ${serviceUsages.length} service usages`);
      }

      return serviceUsages.length;
    } catch (error) {
      logger.error('Error tracking service usage:', error);
      return 0;
    }
  }
}

export const historyService = HistoryService.getInstance();