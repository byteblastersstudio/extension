import { apiClient } from '../../shared/services/apiClient.js';
import { authService } from '../auth/authService.js';
import { getServiceByUrl } from '../../shared/config/services.js';
import { logger } from '../../shared/utils/logger.js';

interface ServiceUsage {
  serviceName: string;
  serviceUrl: string;
  visitCount: number;
  lastVisited: number;
  firstVisited: number;
  urlHash: string;
}

interface ServiceUsagePayload {
  serviceName: string;
  serviceUrl: string;
  visitCount: number;
}

interface ServiceTracker {
  trackedServices: Map<string, ServiceUsage>;
  lastSync: number;
}

export class ServiceUsageTracker {
  private static instance: ServiceUsageTracker;
  private tracking = false;
  private readonly SYNC_INTERVAL_HOURS = 1;

  private serviceTracker: ServiceTracker = {
    trackedServices: new Map(),
    lastSync: 0
  };

  static getInstance(): ServiceUsageTracker {
    if (!this.instance) {
      this.instance = new ServiceUsageTracker();
    }
    return this.instance;
  }

  async initialize(): Promise<void> {
    await this.loadServiceTracker();
  }

  /**
   * Track service usage from browser history
   */
  async trackFromHistory(historyItems: chrome.history.HistoryItem[]): Promise<void> {
    if (this.tracking) return;
    
    try {
      this.tracking = true;
      await this.initialize();

      for (const item of historyItems) {
        if (!item.url || !item.lastVisitTime) continue;

        const service = getServiceByUrl(item.url);
        if (service) {
          await this.updateServiceUsage(service.name, service.url, item.visitCount || 1, item.lastVisitTime);
        }
      }

      await this.saveServiceTracker();
    } finally {
      this.tracking = false;
    }
  }

  /**
   * Track individual service visit
   */
  async trackServiceVisit(url: string): Promise<void> {
    const service = getServiceByUrl(url);
    if (service) {
      await this.updateServiceUsage(service.name, service.url, 1, Date.now());
      await this.saveServiceTracker();
    }
  }

  /**
   * Update service usage tracking
   */
  private async updateServiceUsage(serviceName: string, serviceUrl: string, visitCount: number, visitTime: number): Promise<void> {
    const urlHash = await this.createSimpleHash(serviceUrl);
    const existing = this.serviceTracker.trackedServices.get(urlHash);

    if (existing) {
      existing.visitCount = Math.max(existing.visitCount, visitCount);
      existing.lastVisited = Math.max(existing.lastVisited, visitTime);
    } else {
      this.serviceTracker.trackedServices.set(urlHash, {
        serviceName,
        serviceUrl,
        visitCount,
        lastVisited: visitTime,
        firstVisited: visitTime,
        urlHash
      });
    }
  }

  /**
   * Send service usage data to API
   */
  async syncServiceUsage(): Promise<any> {
    if (this.tracking) {
      throw new Error('Service usage tracking in progress');
    }

    try {
      this.tracking = true;
      await this.initialize();

      const userInfo = await authService.getUserInfo();
      if (!userInfo) {
        throw new Error('User not authenticated');
      }

      // Check if sync is needed
      const now = Date.now();
      const hoursSinceLastSync = (now - this.serviceTracker.lastSync) / (60 * 60 * 1000);
      
      if (hoursSinceLastSync < this.SYNC_INTERVAL_HOURS) {
        return { message: 'Sync not needed yet', hoursSinceLastSync };
      }

      const services = Array.from(this.serviceTracker.trackedServices.values());
      
      if (services.length === 0) {
        this.serviceTracker.lastSync = now;
        await this.saveServiceTracker();
        return { totalServices: 0, synced: 0 };
      }

      let successful = 0;
      let failed = 0;

      for (const service of services) {
        try {
          const payload: ServiceUsagePayload = {
            serviceName: service.serviceName,
            serviceUrl: service.serviceUrl,
            visitCount: service.visitCount
          };

          const response = await apiClient.post('/api/service-usage/track', payload);
          
          if (response.success) {
            successful++;
          } else {
            failed++;
            logger.error('Failed to sync service usage:', service.serviceName, response.error);
          }
        } catch (error) {
          failed++;
          logger.error('Error syncing service usage:', service.serviceName, error);
        }

        // Small delay between requests
        await this.delay(100);
      }

      // Update last sync time on successful completion
      if (successful > 0) {
        this.serviceTracker.lastSync = now;
        await this.saveServiceTracker();
      }

      return {
        totalServices: services.length,
        synced: successful,
        failed,
        lastSync: new Date(now).toISOString()
      };

    } finally {
      this.tracking = false;
    }
  }

  /**
   * Check if sync is needed
   */
  async isSyncNeeded(): Promise<boolean> {
    await this.initialize();
    
    const now = Date.now();
    const hoursSinceLastSync = (now - this.serviceTracker.lastSync) / (60 * 60 * 1000);
    
    return hoursSinceLastSync >= this.SYNC_INTERVAL_HOURS && this.serviceTracker.trackedServices.size > 0;
  }

  /**
   * Get service usage statistics
   */
  async getServiceStats(): Promise<any> {
    await this.initialize();
    
    const services = Array.from(this.serviceTracker.trackedServices.values());
    const now = Date.now();
    const hoursSinceLastSync = this.serviceTracker.lastSync ? 
      (now - this.serviceTracker.lastSync) / (60 * 60 * 1000) : null;

    return {
      totalServicesTracked: services.length,
      lastSync: this.serviceTracker.lastSync ? 
        new Date(this.serviceTracker.lastSync).toLocaleString() : 'Never',
      hoursSinceLastSync: hoursSinceLastSync ? Math.floor(hoursSinceLastSync) : null,
      services: services.map(s => ({
        name: s.serviceName,
        url: s.serviceUrl,
        visitCount: s.visitCount,
        lastVisited: new Date(s.lastVisited).toLocaleString(),
        firstVisited: new Date(s.firstVisited).toLocaleString()
      })).sort((a, b) => b.visitCount - a.visitCount)
    };
  }

  /**
   * Reset service tracking data
   */
  async resetServiceData(): Promise<void> {
    this.serviceTracker = {
      trackedServices: new Map(),
      lastSync: 0
    };
    await this.saveServiceTracker();
  }

  // Utility methods
  private async createSimpleHash(data: string): Promise<string> {
    try {
      const encoder = new TextEncoder();
      const hashBuffer = await crypto.subtle.digest('SHA-256', encoder.encode(data));
      return Array.from(new Uint8Array(hashBuffer)).map(b => b.toString(16).padStart(2, '0')).join('');
    } catch (error) {
      return btoa(data).replace(/[^a-zA-Z0-9]/g, '').substring(0, 32);
    }
  }

  private async loadServiceTracker(): Promise<void> {
    try {
      const saved = await this.getStorageItem('serviceTracker');
      if (saved) {
        const parsed = JSON.parse(saved);
        this.serviceTracker = {
          trackedServices: new Map(parsed.trackedServices || []),
          lastSync: parsed.lastSync || 0
        };
      }
    } catch (error) {
      logger.error('Error loading service tracker:', error);
    }
  }

  private async saveServiceTracker(): Promise<void> {
    try {
      const toSave = {
        trackedServices: Array.from(this.serviceTracker.trackedServices.entries()),
        lastSync: this.serviceTracker.lastSync
      };
      await this.setStorageItem('serviceTracker', JSON.stringify(toSave));
    } catch (error) {
      logger.error('Error saving service tracker:', error);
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
}

export const serviceUsageTracker = ServiceUsageTracker.getInstance();