// src/services/feedbackSubmitter.ts
import { apiClient } from '../../shared/services/apiClient.js';
import { authService } from '../auth/authService.js';
import { logger } from '../../shared/utils/logger.js';

export interface FeedbackData {
  overall: number;
  design: number;
  intuitive: number;
  rca: number;
  suggestions?: string;
  runbook?: string; // base64 encoded PDF data
}

export interface FeedbackResponse {
  id: string;
  userId: string;
  overall: number;
  design: number;
  intuitive: number;
  rca: number;
  suggestions: string | null;
  hasRunbook: boolean;
  createdAt: string;
  user: {
    id: string;
    name: string;
    email: string;
  };
}

class FeedbackSubmitter {
  private readonly submitUrl = '/api/v1/feedback';

  /**
   * Submit feedback to the backend
   */
  public async submitFeedback(feedbackData: FeedbackData): Promise<{ success: boolean; data?: FeedbackResponse; error?: string }> {
    try {
      // Check authentication first
      const isAuthenticated = await authService.isAuthenticated();
      if (!isAuthenticated) {
        return {
          success: false,
          error: 'User is not authenticated. Please log in first.'
        };
      }

      // Validate feedback data
      const validation = this.validateFeedbackData(feedbackData);
      if (!validation.isValid) {
        return {
          success: false,
          error: validation.errors.join(', ')
        };
      }

      // Prepare feedback payload
      const feedbackPayload = {
        overall: feedbackData.overall,
        design: feedbackData.design,
        intuitive: feedbackData.intuitive,
        rca: feedbackData.rca,
        suggestions: feedbackData.suggestions || null,
        runbook: feedbackData.runbook || null
      };

      // Debug: Log payload structure and sizes
      logger.debug('FEEDBACK DEBUG - Payload Structure:', {
        overall: feedbackPayload.overall,
        design: feedbackPayload.design,
        intuitive: feedbackPayload.intuitive,
        rca: feedbackPayload.rca,
        suggestions: feedbackPayload.suggestions ?
          `"${feedbackPayload.suggestions.substring(0, 100)}${feedbackPayload.suggestions.length > 100 ? '...' : ''}"`
          : null,
        hasRunbook: !!feedbackPayload.runbook,
        runbookSize: feedbackPayload.runbook ? `${feedbackPayload.runbook.length} chars` : 'none'
      });
      logger.debug('FEEDBACK DEBUG - URL:', this.submitUrl);
      logger.debug('FEEDBACK DEBUG - Total payload size:', JSON.stringify(feedbackPayload).length, 'chars');
      
      // Submit feedback using apiClient
      const response = await apiClient.post<FeedbackResponse>(this.submitUrl, feedbackPayload);
      logger.success('Feedback submitted successfully:', response);
      if (!response.success) {
        return {
          success: false,
          error: response.error || 'Failed to submit feedback'
        };
      }

      return {
        success: true,
        data: response.data
      };

    } catch (error: unknown) {
      logger.error('Error submitting feedback:', error);
      
      let errorMessage = 'Unknown error occurred';
      if (error instanceof Error) {
        errorMessage = error.message;
      }

      return {
        success: false,
        error: errorMessage
      };
    }
  }

  /**
   * Convert file to base64 string for upload
   */
  public async fileToBase64(file: File): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        if (typeof reader.result === 'string') {
          // Remove the data:application/pdf;base64, prefix
          const base64 = reader.result.split(',')[1];
          resolve(base64);
        } else {
          reject(new Error('Failed to convert file to base64'));
        }
      };
      reader.onerror = () => reject(new Error('Error reading file'));
      reader.readAsDataURL(file);
    });
  }

  /**
   * Validate feedback data before submission
   */
  private validateFeedbackData(data: Partial<FeedbackData>): { isValid: boolean; errors: string[] } {
    const errors: string[] = [];
    
    // Check required fields
    if (!data.overall || !Number.isInteger(data.overall) || data.overall < 1 || data.overall > 10) {
      errors.push('Overall rating must be an integer between 1 and 10');
    }
    
    if (!data.design || !Number.isInteger(data.design) || data.design < 1 || data.design > 10) {
      errors.push('Design rating must be an integer between 1 and 10');
    }
    
    if (!data.intuitive || !Number.isInteger(data.intuitive) || data.intuitive < 1 || data.intuitive > 10) {
      errors.push('Intuitive rating must be an integer between 1 and 10');
    }
    
    if (!data.rca || !Number.isInteger(data.rca) || data.rca < 1 || data.rca > 10) {
      errors.push('RCA rating must be an integer between 1 and 10');
    }

    // Validate suggestions length if provided
    if (data.suggestions && data.suggestions.length > 5000) {
      errors.push('Suggestions must be less than 5000 characters');
    }

    return {
      isValid: errors.length === 0,
      errors
    };
  }

  /**
   * Get feedback submission statistics
   */
  public getStats(): any {
    return {
      submitUrl: this.submitUrl,
      status: 'Ready for feedback submission'
    };
  }
}

export const feedbackSubmitter = new FeedbackSubmitter();