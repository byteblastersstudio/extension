/**
 * Context Manager
 *
 * Manages context caching, storage, and retrieval for autonomous mode.
 * Handles chrome.storage optimization and memory management.
 */

import { ExtractedContent, CachedContext, ContextState, StorageKeys } from './types.js';
import { logger } from '../../shared/utils/logger.js';
import ENV from '../../shared/config/env.js';

export class ContextManager {
    private static readonly CACHE_TTL = ENV.AUTONOMOUS_MODE.CACHE_TTL;
    private static readonly MAX_CACHE_ENTRIES = ENV.AUTONOMOUS_MODE.MAX_CACHE_ENTRIES;
    private static readonly CONTEXT_REFRESH_INTERVAL = ENV.AUTONOMOUS_MODE.CONTEXT_REFRESH_INTERVAL;

    /**
     * Check if extension context is still valid
     */
    private static isContextValid(): boolean {
        try {
            // Try to access chrome.runtime.id - this will throw if context is invalidated
            return !!chrome?.runtime?.id;
        } catch {
            return false;
        }
    }

    /**
     * Store current page context
     */
    static async storeCurrentPageContext(content: ExtractedContent): Promise<void> {
        if (!this.isContextValid()) {
            logger.debug('[ContextManager] Extension context invalidated, skipping storage');
            return;
        }

        try {
            await chrome.storage.local.set({
                [StorageKeys.CURRENT_PAGE_CONTEXT]: content,
            });

            logger.debug('[ContextManager] Stored current page context:', {
                url: content.url,
                timestamp: content.timestamp,
            });
        } catch (error) {
            logger.error('[ContextManager] Error storing current page context:', error);
        }
    }

    /**
     * Get current page context
     */
    static async getCurrentPageContext(): Promise<ExtractedContent | null> {
        if (!this.isContextValid()) {
            logger.debug('[ContextManager] Extension context invalidated, cannot get context');
            return null;
        }

        try {
            const result = await chrome.storage.local.get(StorageKeys.CURRENT_PAGE_CONTEXT);
            return result[StorageKeys.CURRENT_PAGE_CONTEXT] || null;
        } catch (error) {
            logger.error('[ContextManager] Error getting current page context:', error);
            return null;
        }
    }

    /**
     * Cache context for a URL
     */
    static async cacheContext(url: string, content: ExtractedContent): Promise<void> {
        if (!this.isContextValid()) {
            logger.debug('[ContextManager] Extension context invalidated, skipping cache');
            return;
        }

        try {
            // Get existing cache
            const cache = await this.getCache();

            // Create cache entry
            const entry: CachedContext = {
                content,
                expiry: Date.now() + this.CACHE_TTL,
                url,
            };

            // Add to cache
            cache.set(url, entry);

            // Enforce max cache size (LRU eviction)
            if (cache.size > this.MAX_CACHE_ENTRIES) {
                const firstKey = cache.keys().next().value;
                cache.delete(firstKey);
                logger.debug(`[ContextManager] Evicted oldest cache entry: ${firstKey}`);
            }

            // Store updated cache
            await this.storeCache(cache);

            logger.debug(`[ContextManager] Cached context for: ${url}`, {
                cacheSize: cache.size,
                expiry: new Date(entry.expiry).toISOString(),
            });
        } catch (error) {
            logger.error('[ContextManager] Error caching context:', error);
        }
    }

    /**
     * Get cached context for a URL
     */
    static async getCachedContext(url: string): Promise<ExtractedContent | null> {
        try {
            const cache = await this.getCache();
            const entry = cache.get(url);

            if (!entry) {
                logger.debug(`[ContextManager] No cache entry for: ${url}`);
                return null;
            }

            // Check if expired
            if (Date.now() > entry.expiry) {
                logger.debug(`[ContextManager] Cache entry expired for: ${url}`);
                cache.delete(url);
                await this.storeCache(cache);
                return null;
            }

            logger.debug(`[ContextManager] Cache hit for: ${url}`);
            return entry.content;
        } catch (error) {
            logger.error('[ContextManager] Error getting cached context:', error);
            return null;
        }
    }

    /**
     * Clear cache for a specific URL
     */
    static async clearCacheForUrl(url: string): Promise<void> {
        try {
            const cache = await this.getCache();
            cache.delete(url);
            await this.storeCache(cache);

            logger.debug(`[ContextManager] Cleared cache for: ${url}`);
        } catch (error) {
            logger.error('[ContextManager] Error clearing cache:', error);
        }
    }

    /**
     * Clear all cached context
     */
    static async clearAllCache(): Promise<void> {
        try {
            await chrome.storage.local.remove(StorageKeys.CONTEXT_CACHE as string);
            logger.debug('[ContextManager] Cleared all cache');
        } catch (error) {
            logger.error('[ContextManager] Error clearing all cache:', error);
        }
    }

    /**
     * Get the entire cache as a Map
     */
    private static async getCache(): Promise<Map<string, CachedContext>> {
        if (!this.isContextValid()) {
            logger.debug('[ContextManager] Extension context invalidated, returning empty cache');
            return new Map();
        }

        try {
            const result = await chrome.storage.local.get(StorageKeys.CONTEXT_CACHE);
            const cacheData = result[StorageKeys.CONTEXT_CACHE];

            if (!cacheData) {
                return new Map();
            }

            // Convert stored object back to Map
            return new Map(Object.entries(cacheData));
        } catch (error) {
            logger.error('[ContextManager] Error getting cache:', error);
            return new Map();
        }
    }

    /**
     * Store the entire cache
     */
    private static async storeCache(cache: Map<string, CachedContext>): Promise<void> {
        if (!this.isContextValid()) {
            logger.debug('[ContextManager] Extension context invalidated, skipping cache storage');
            return;
        }

        try {
            // Convert Map to object for storage
            const cacheObject = Object.fromEntries(cache);

            await chrome.storage.local.set({
                [StorageKeys.CONTEXT_CACHE]: cacheObject,
            });
        } catch (error) {
            logger.error('[ContextManager] Error storing cache:', error);
        }
    }

    /**
     * Check if context should be sent for current chat/URL combination
     */
    static async shouldSendContext(url: string, chatId: string): Promise<boolean> {
        try {
            const lastState = await this.getLastContextState();

            // Send if never sent
            if (!lastState) {
                logger.debug('[ContextManager] No previous context state, should send');
                return true;
            }

            // Send if new chat
            if (lastState.chatId !== chatId) {
                logger.debug('[ContextManager] New chat ID, should send');
                return true;
            }

            // Send if URL changed
            if (lastState.url !== url) {
                logger.debug('[ContextManager] URL changed, should send');
                return true;
            }

            // Send if too much time has passed (stale context)
            const timeSinceLastSent = Date.now() - lastState.timestamp;
            if (timeSinceLastSent > this.CONTEXT_REFRESH_INTERVAL) {
                logger.debug(`[ContextManager] Context stale (${timeSinceLastSent}ms old), should send`);
                return true;
            }

            logger.debug('[ContextManager] Context already sent for this URL/chat, skip');
            return false;
        } catch (error) {
            logger.error('[ContextManager] Error checking if should send context:', error);
            return true; // Default to sending on error
        }
    }

    /**
     * Mark context as sent for current chat/URL
     */
    static async markContextAsSent(url: string, chatId: string, contentHash?: string): Promise<void> {
        try {
            const state: ContextState = {
                chatId,
                url,
                timestamp: Date.now(),
                contextSent: true,
                contentHash,
            };

            await chrome.storage.local.set({
                [StorageKeys.LAST_CONTEXT_STATE]: state,
            });

            logger.debug('[ContextManager] Marked context as sent:', state);
        } catch (error) {
            logger.error('[ContextManager] Error marking context as sent:', error);
        }
    }

    /**
     * Get last context state
     */
    static async getLastContextState(): Promise<ContextState | null> {
        try {
            const result = await chrome.storage.local.get(StorageKeys.LAST_CONTEXT_STATE);
            return result[StorageKeys.LAST_CONTEXT_STATE] || null;
        } catch (error) {
            logger.error('[ContextManager] Error getting last context state:', error);
            return null;
        }
    }

    /**
     * Clear last context state
     */
    static async clearLastContextState(): Promise<void> {
        try {
            await chrome.storage.local.remove(StorageKeys.LAST_CONTEXT_STATE as string);
            logger.debug('[ContextManager] Cleared last context state');
        } catch (error) {
            logger.error('[ContextManager] Error clearing last context state:', error);
        }
    }

    /**
     * Generate hash for content (for deduplication)
     */
    static hashContent(content: string): string {
        let hash = 0;
        for (let i = 0; i < content.length; i++) {
            const char = content.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash; // Convert to 32-bit integer
        }
        return hash.toString(36);
    }

    /**
     * Clean up expired cache entries
     */
    static async cleanupExpiredEntries(): Promise<number> {
        try {
            const cache = await this.getCache();
            const now = Date.now();
            let removedCount = 0;

            for (const [url, entry] of cache.entries()) {
                if (now > entry.expiry) {
                    cache.delete(url);
                    removedCount++;
                }
            }

            if (removedCount > 0) {
                await this.storeCache(cache);
                logger.debug(`[ContextManager] Cleaned up ${removedCount} expired entries`);
            }

            return removedCount;
        } catch (error) {
            logger.error('[ContextManager] Error cleaning up expired entries:', error);
            return 0;
        }
    }

    /**
     * Get cache statistics
     */
    static async getCacheStats(): Promise<{
        totalEntries: number;
        totalSize: number;
        oldestEntry: Date | null;
        newestEntry: Date | null;
    }> {
        try {
            const cache = await this.getCache();
            let totalSize = 0;
            let oldestTimestamp = Infinity;
            let newestTimestamp = 0;

            for (const entry of cache.values()) {
                totalSize += JSON.stringify(entry).length;
                oldestTimestamp = Math.min(oldestTimestamp, entry.content.timestamp);
                newestTimestamp = Math.max(newestTimestamp, entry.content.timestamp);
            }

            return {
                totalEntries: cache.size,
                totalSize,
                oldestEntry: oldestTimestamp !== Infinity ? new Date(oldestTimestamp) : null,
                newestEntry: newestTimestamp !== 0 ? new Date(newestTimestamp) : null,
            };
        } catch (error) {
            logger.error('[ContextManager] Error getting cache stats:', error);
            return {
                totalEntries: 0,
                totalSize: 0,
                oldestEntry: null,
                newestEntry: null,
            };
        }
    }
}

export default ContextManager;
