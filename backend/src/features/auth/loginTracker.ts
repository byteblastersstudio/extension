// services/loginTracker.ts - Extension login tracking and analytics

import { apiClient } from '../../shared/services/apiClient.js';
import { logger } from '../../shared/utils/logger.js';

interface LoginResponse {
  success: boolean;
  data?: {
    loginId: string;
    isFirstLogin: boolean;
    loginTime: string;
  };
  error?: string;
}

interface LoginHistoryItem {
  id: string;
  loginAt: string;
  ipAddress: string;
  userAgent: string;
  source: string;
  country: string | null;
  city: string | null;
}

interface LoginHistoryResponse {
  success: boolean;
  data?: {
    loginHistory: LoginHistoryItem[];
    pagination: {
      page: number;
      limit: number;
      total: number;
      pages: number;
    };
  };
}

interface LoginStatsResponse {
  success: boolean;
  data?: {
    firstLoginAt: string;
    lastLoginAt: string;
    lastLoginSource: string;
    totalLogins: number;
    isFirstLogin: boolean;
    accountCreatedAt: string;
    loginsBySource: {
      extension: number;
      web: number;
    };
  };
}

export class LoginTracker {
  private static instance: LoginTracker;
  private sessionRecorded = false;
  private isFirstLogin = false;

  private constructor() {}

  static getInstance(): LoginTracker {
    if (!this.instance) {
      this.instance = new LoginTracker();
    }
    return this.instance;
  }

  /**
   * Record a login event when user opens/interacts with extension
   */
  async recordLogin(): Promise<LoginResponse | null> {
    try {
      // Avoid duplicate login calls per session
      if (this.sessionRecorded) {
        return null;
      }

      const response = await apiClient.post('/api/v1/user/login', {
        source: 'extension'
      });

      if (response.success && response.data) {
        this.sessionRecorded = true;
        this.isFirstLogin = response.data.isFirstLogin;
        
        // Store login information for future sessions
        await this.setStorageItem('isFirstLogin', response.data.isFirstLogin?.toString() ?? 'false');
        await this.setStorageItem('lastLoginTime', response.data.loginTime ?? '');
        await this.setStorageItem('hasLoggedInBefore', 'true');
        
        logger.info(`Login recorded: ${response.data.isFirstLogin ? 'First time user!' : 'Returning user'}`);
        
        return response;
      }

      return null;
    } catch (error) {
      logger.error('Failed to record login:', error);
      // Don't block extension functionality if login recording fails
      return null;
    }
  }

  /**
   * Ensure session is recorded - safe to call multiple times
   */
  async ensureSessionRecorded(): Promise<boolean> {
    if (this.sessionRecorded) {
      return true;
    }

    const result = await this.recordLogin();
    return result?.success || false;
  }

  /**
   * Check if this is user's first time using the extension
   */
  async isFirstTimeUser(): Promise<boolean> {
    try {
      // Check if we already know from this session
      if (this.sessionRecorded) {
        return this.isFirstLogin;
      }

      // Check if user has ever logged in before by checking stored login time
      const lastLoginTime = await this.getStorageItem('lastLoginTime');
      const hasLoggedInBefore = await this.getStorageItem('hasLoggedInBefore');
      
      // If no previous login records exist, this is definitely a first login
      if (!lastLoginTime && !hasLoggedInBefore) {
        // Record login to get server confirmation
        const loginResult = await this.recordLogin();
        return loginResult?.data?.isFirstLogin ?? true;
      }

      // If we have previous login records, this is not a first login
      if (hasLoggedInBefore === 'true') {
        // Still record the current session but mark as returning user
        await this.recordLogin();
        return false;
      }

      // Fallback: record login to get definitive answer from server
      const loginResult = await this.recordLogin();
      return loginResult?.data?.isFirstLogin || false;
    } catch (error) {
      logger.error('Error checking first time user status:', error);
      return false;
    }
  }

  /**
   * Get user's login history (for analytics/dashboard)
   */
  async getLoginHistory(page = 1, limit = 20): Promise<LoginHistoryResponse | null> {
    try {
      const response = await apiClient.get(`/api/v1/user/login-history?page=${page}&limit=${limit}&source=extension`);
      return response;
    } catch (error) {
      logger.error('Failed to get login history:', error);
      return null;
    }
  }

  /**
   * Get user's login statistics
   */
  async getLoginStats(): Promise<LoginStatsResponse | null> {
    try {
      const response = await apiClient.get('/api/v1/user/login-stats');
      return response;
    } catch (error) {
      logger.error('Failed to get login stats:', error);
      return null;
    }
  }

  /**
   * Reset session flag (call on extension restart)
   */
  resetSession(): void {
    this.sessionRecorded = false;
    this.isFirstLogin = false;
  }

  /**
   * Clear all stored login data (for testing/debugging)
   */
  async clearStoredData(): Promise<void> {
    try {
      await this.setStorageItem('isFirstLogin', '');
      await this.setStorageItem('lastLoginTime', '');
      await this.setStorageItem('hasLoggedInBefore', '');
      this.resetSession();
      logger.info('Cleared all stored login data');
    } catch (error) {
      logger.error('Error clearing stored data:', error);
    }
  }

  /**
   * Get session status
   */
  isSessionRecorded(): boolean {
    return this.sessionRecorded;
  }

  /**
   * Handle extension startup - record login and detect first-time user
   */
  async handleExtensionStart(): Promise<{ isFirstLogin: boolean; loginRecorded: boolean }> {
    try {
      const loginResult = await this.recordLogin();
      
      if (loginResult?.success && loginResult.data) {
        return {
          isFirstLogin: loginResult.data.isFirstLogin,
          loginRecorded: true
        };
      }

      return {
        isFirstLogin: false,
        loginRecorded: false
      };
    } catch (error) {
      logger.error('Error handling extension start:', error);
      return {
        isFirstLogin: false,
        loginRecorded: false
      };
    }
  }

  /**
   * Get user engagement summary for dashboard
   */
  async getUserEngagementSummary(): Promise<any> {
    try {
      const stats = await this.getLoginStats();
      if (!stats?.success || !stats.data) return null;

      const data = stats.data;
      return {
        isFirstTimeUser: data.isFirstLogin,
        totalExtensionLogins: data.loginsBySource.extension || 0,
        firstLoginDate: new Date(data.firstLoginAt).toLocaleDateString(),
        lastLoginDate: new Date(data.lastLoginAt).toLocaleDateString(),
        accountAge: this.calculateDaysSince(data.accountCreatedAt)
      };
    } catch (error) {
      logger.error('Error getting engagement summary:', error);
      return null;
    }
  }

  /**
   * Calculate days since a given date
   */
  private calculateDaysSince(dateString: string): number {
    const date = new Date(dateString);
    const now = new Date();
    const diffTime = Math.abs(now.getTime() - date.getTime());
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  }

  // Storage helper methods
  private async getStorageItem(key: string): Promise<string | null> {
    return new Promise((resolve) => {
      if (!chrome.storage?.local) { 
        resolve(null); 
        return; 
      }
      chrome.storage.local.get([key], (result) => {
        resolve(result[key] || null);
      });
    });
  }

  private async setStorageItem(key: string, value: string): Promise<void> {
    return new Promise((resolve) => {
      if (!chrome.storage?.local) { 
        resolve(); 
        return; 
      }
      chrome.storage.local.set({ [key]: value }, resolve);
    });
  }
}

export const loginTracker = LoginTracker.getInstance();