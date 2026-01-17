import { apiClient } from '../../shared/services/apiClient.js';
import { logger } from '../../shared/utils/logger.js';

// Chat interfaces
export interface ChatSession {
  chat_id: string;
  chat_name: string;
  source: string;
  created_at: string;
}

export interface PaginatedChatsResponse {
  page: number;
  page_size: number;
  total_chats: number;
  total_pages: number;
  chats: ChatSession[];
}

export interface ChatMessage {
  id: string;
  chat_id: string;
  content: string;
  timestamp: string;
  files?: string[];
  has_context?: boolean;
  has_attachments:boolean;
  attachment_filenames?:string[];
  like?: boolean;
  dislike?: boolean;
}

export interface PaginatedMessagesResponse {
  chat_id: string;
  page: number;
  page_size: number;
  total_messages: number;
  total_pages: number;
  has_next: boolean;
  has_previous: boolean;
  messages: ChatMessage[];
}

export interface CreateChatRequest {
  title?: string;
}

export interface SerializedFile {
  name: string;
  type: string;
  buffer: number[]; // Array of bytes (Uint8Array converted to array)
}

export interface SendMessageRequest {
  type: string;
  chatId: string;
  message: string;
  files?: SerializedFile[];
}


// Simple local storage for current chat
interface ChatStorage {
  currentChatId: string | null;
}

/**
 * Modular Chat Service - Handles all chat operations
 * Frontend can call: createChat, sendMessage, getHistory, etc.
 */
class ChatService {
  private storageKey = 'chatService';

  // === CORE CHAT OPERATIONS ===

  /**
   * Create a new chat session
   */
  async createChat(request?: CreateChatRequest): Promise<{
    success: boolean;
    chatId?: string;
    error?: string;
  }> {
    try {
      logger.debug('Creating new chat session...');
      
      const response = await apiClient.post('/start-chat', {
        title: request?.title || `Chat ${new Date().toLocaleString()}`
      }, true, true);

      if (!response.success || !response.data?.chat_id) {
        return {
          success: false,
          error: response.error || 'Failed to create chat session'
        };
      }

      const chatId = response.data.chat_id;
      
      // Set as current chat
      await this.setCurrentChatId(chatId);
      
      logger.info('New chat session created:', chatId);
      
      return {
        success: true,
        chatId
      };

    } catch (error: any) {
      logger.error('Failed to create chat session:', error);
      return {
        success: false,
        error: error.message || 'Failed to create chat session'
      };
    }
  }

  /**
   * Send message to current or specific chat
   */
  async sendMessage(request: SendMessageRequest): Promise<{
    success: boolean;
    response?: string;
    error?: string;
  }> {
    try {
      const { chatId, message, files } = request;
      
      if (!chatId || !message?.trim()) {
        return {
          success: false,
          error: 'Chat ID and message are required'
        };
      }

      logger.debug(`Sending message to chat ${chatId}:`, message.substring(0, 100));

      // This will be handled by LLM Handler, but Chat Service manages the session
      // Return success - actual LLM processing happens in LLM Handler
      return {
        success: true,
        response: 'Message queued for processing'
      };

    } catch (error: any) {
      logger.error('Failed to send message:', error);
      return {
        success: false,
        error: error.message || 'Failed to send message'
      };
    }
  }

  /**
   * Get list of user's chats with pagination
   */
  async getChatHistory(
    page: number = 1,
    pageSize: number = 10
  ): Promise<{
    success: boolean;
    data?: PaginatedChatsResponse;
    chats?: ChatSession[];
    error?: string;
  }> {
    try {
      if (page < 1) {
        return {
          success: false,
          error: 'Page number must be greater than 0'
        };
      }

      if (pageSize < 1 || pageSize > 100) {
        return {
          success: false,
          error: 'Page size must be between 1 and 100'
        };
      }

      logger.debug(`Fetching chat history (page: ${page}, pageSize: ${pageSize})...`);

      const response = await apiClient.get(`/user_chats?page=${page}&page_size=${pageSize}`, true, true);

      if (!response.success) {
        return {
          success: false,
          error: response.error || 'Failed to fetch chat history'
        };
      }

      const paginatedData: PaginatedChatsResponse = response.data;

      logger.debug(
        `Retrieved ${paginatedData.chats.length} chat sessions ` +
        `(page ${paginatedData.page}/${paginatedData.total_pages}, total: ${paginatedData.total_chats})`
      );

      return {
        success: true,
        data: paginatedData,
        chats: paginatedData.chats // For backward compatibility
      };

    } catch (error: any) {
      logger.error('Failed to get chat history:', error);
      return {
        success: false,
        error: error.message || 'Failed to get chat history'
      };
    }
  }

  /**
   * Get messages for a specific chat with pagination
   */
  async getChatMessages(
    chatId: string,
    page: number = 1,
    pageSize: number = 10
  ): Promise<{
    success: boolean;
    data?: PaginatedMessagesResponse;
    messages?: ChatMessage[];
    error?: string;
  }> {
    try {
      if (!chatId) {
        return {
          success: false,
          error: 'Chat ID is required'
        };
      }

      if (page < 1) {
        return {
          success: false,
          error: 'Page number must be greater than 0'
        };
      }

      if (pageSize < 1 || pageSize > 100) {
        return {
          success: false,
          error: 'Page size must be between 1 and 100'
        };
      }

      logger.debug(`Fetching messages for chat ${chatId} (page: ${page}, pageSize: ${pageSize})`);

      const response = await apiClient.post('/chat_history', {
        chat_id: chatId,
        page: page,
        page_size: pageSize
      }, true, true);

      if (!response.success) {
        return {
          success: false,
          error: response.error || 'Failed to fetch chat messages'
        };
      }

      const paginatedData: PaginatedMessagesResponse = response.data;

      logger.debug(
        `Retrieved ${paginatedData.messages.length} messages for chat ${chatId} ` +
        `(page ${paginatedData.page}/${paginatedData.total_pages}, total: ${paginatedData.total_messages})`
      );

      return {
        success: true,
        data: paginatedData,
        messages: paginatedData.messages // For backward compatibility
      };

    } catch (error: any) {
      logger.error('Failed to get chat messages:', error);
      return {
        success: false,
        error: error.message || 'Failed to get chat messages'
      };
    }
  }

  /**
   * Switch to existing chat
   */
  async switchToChat(chatId: string): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      if (!chatId) {
        return {
          success: false,
          error: 'Chat ID is required'
        };
      }

      // Verify chat exists by trying to fetch it
      const chatCheck = await apiClient.get(`/api/chats/${chatId}`);
      
      if (!chatCheck.success) {
        return {
          success: false,
          error: 'Chat not found or access denied'
        };
      }

      await this.setCurrentChatId(chatId);
      
      logger.info('Switched to chat:', chatId);
      
      return { success: true };

    } catch (error: any) {
      logger.error('Failed to switch to chat:', error);
      return {
        success: false,
        error: error.message || 'Failed to switch to chat'
      };
    }
  }

  /**
   * Delete a chat
   */
  async deleteChat(chatId: string): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      if (!chatId) {
        return {
          success: false,
          error: 'Chat ID is required'
        };
      }

      logger.debug('Deleting chat:', chatId);

      const response = await apiClient.delete(`/delete_chat/${chatId}`, true, true);

      if (!response.success) {
        return {
          success: false,
          error: response.error || 'Failed to delete chat'
        };
      }

      // If this was current chat, clear it
      const currentChatId = await this.getCurrentChatId();
      if (currentChatId === chatId) {
        await this.setCurrentChatId(null);
      }

      logger.info('Chat deleted:', chatId);

      return { success: true };

    } catch (error: any) {
      logger.error('Failed to delete chat:', error);
      return {
        success: false,
        error: error.message || 'Failed to delete chat'
      };
    }
  }

  /**
   * Rename a chat
   */
  async renameChat(chatId: string, newTitle: string): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      if (!chatId) {
        return {
          success: false,
          error: 'Chat ID is required'
        };
      }

      if (!newTitle || !newTitle.trim()) {
        return {
          success: false,
          error: 'New title is required'
        };
      }

      logger.debug('Renaming chat:', chatId);

      const response = await apiClient.put('/rename_chat', {
        chat_id: chatId,
        new_title: newTitle.trim()
      }, true, true);

      if (!response.success) {
        return {
          success: false,
          error: response.error || 'Failed to rename chat'
        };
      }

      logger.info('Chat renamed:', chatId);

      return { success: true };

    } catch (error: any) {
      logger.error('Failed to rename chat:', error);
      return {
        success: false,
        error: error.message || 'Failed to rename chat'
      };
    }
  }

  /**
   * Review a message with like/dislike
   */
  async reviewMessage(
    chatId: string,
    message_id: string,
    like: boolean,
    dislike: boolean
  ): Promise<{
    success: boolean;
    error?: string;
  }> {
    try {
      if (!chatId || !message_id) {
        return {
          success: false,
          error: 'Chat ID and message ID are required'
        };
      }
      logger.debug(`Reviewing message ${message_id} in chat ${chatId}`);
      const response = await apiClient.put('/message_review', {
        chat_id: chatId,
        message_id: message_id,
        like,
        dislike
      }, true, true);
      if (!response.success) {
        return {
          success: false,
          error: response.error || 'Failed to review message'
        };
      }
      logger.info(`Message ${message_id} reviewed successfully`);
      return { success: true };
    } catch (error: any) {
      logger.error('Failed to review message:', error);
      return {
        success: false,
        error: error.message || 'Failed to review message'
      };
    }
  }

  // === SESSION MANAGEMENT ===

  /**
   * Get current active chat ID
   */
  async getCurrentChatId(): Promise<string | null> {
    try {
      const storage = await this.getStorage();
      return storage.currentChatId;
    } catch (error) {
      logger.error('Error getting current chat ID:', error);
      return null;
    }
  }

  /**
   * Set current active chat ID
   */
  async setCurrentChatId(chatId: string | null): Promise<void> {
    try {
      await chrome.storage.local.set({
        [this.storageKey]: { currentChatId: chatId }
      });
      logger.debug('Current chat ID updated:', chatId);
    } catch (error) {
      logger.error('Error setting current chat ID:', error);
    }
  }

  /**
   * Get or create current chat session
   * Ensures there's always an active chat for messaging
   */
  async ensureActiveChat(): Promise<string | null> {
    try {
      // Check if we have a current chat
      const currentChatId = await this.getCurrentChatId();
      
      if (currentChatId) {
        // Verify it still exists on backend
        const chatCheck = await apiClient.get(`/api/chats/${currentChatId}`);
        if (chatCheck.success) {
          return currentChatId;
        }
      }

      // No valid current chat, create a new one
      const newChatResult = await this.createChat();
      
      if (newChatResult.success && newChatResult.chatId) {
        return newChatResult.chatId;
      }

      return null;

    } catch (error) {
      logger.error('Error ensuring active chat:', error);
      return null;
    }
  }

  /**
   * Clear all local chat data (for logout)
   */
  async clearLocalData(): Promise<void> {
    try {
      await chrome.storage.local.remove(this.storageKey);
      logger.info('Local chat data cleared');
    } catch (error) {
      logger.error('Error clearing local chat data:', error);
    }
  }

  // === UTILITY METHODS ===

  /**
   * Get current chat info
   */
  async getCurrentChatInfo(): Promise<{
    success: boolean;
    chat?: ChatSession;
    error?: string;
  }> {
    try {
      const currentChatId = await this.getCurrentChatId();
      
      if (!currentChatId) {
        return {
          success: false,
          error: 'No active chat session'
        };
      }

      const response = await apiClient.get(`/api/chats/${currentChatId}`);
      
      if (!response.success) {
        return {
          success: false,
          error: response.error || 'Failed to get chat info'
        };
      }

      return {
        success: true,
        chat: response.data
      };

    } catch (error: any) {
      logger.error('Error getting current chat info:', error);
      return {
        success: false,
        error: error.message || 'Failed to get chat info'
      };
    }
  }

  // Private helper methods
  private async getStorage(): Promise<ChatStorage> {
    const result = await chrome.storage.local.get([this.storageKey]);
    return result[this.storageKey] || { currentChatId: null };
  }
}

// Export singleton instance
export const chatService = new ChatService();