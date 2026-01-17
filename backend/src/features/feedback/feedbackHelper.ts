// src/utils/feedbackHelper.ts
import { FeedbackData } from './feedbackSubmitter.js';

export interface FeedbackSubmissionResult {
  success: boolean;
  data?: any;
  error?: string;
}

/**
 * Helper function for frontend to submit feedback via Chrome extension messaging
 */
export const submitFeedbackToBackend = (feedbackData: FeedbackData): Promise<FeedbackSubmissionResult> => {
  return new Promise((resolve) => {
    if (typeof chrome === 'undefined' || !chrome.runtime) {
      resolve({
        success: false,
        error: 'Chrome extension runtime not available'
      });
      return;
    }

    chrome.runtime.sendMessage(
      {
        type: "submitFeedback",
        feedbackData: feedbackData
      },
      (response: FeedbackSubmissionResult) => {
        if (chrome.runtime.lastError) {
          resolve({
            success: false,
            error: chrome.runtime.lastError.message || 'Extension communication error'
          });
          return;
        }

        resolve(response || {
          success: false,
          error: 'No response from background script'
        });
      }
    );
  });
};

/**
 * Convert file to base64 string for upload
 */
export const fileToBase64 = (file: File): Promise<string> => {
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
};

/**
 * Validate feedback data before submission
 */
export const validateFeedbackData = (data: Partial<FeedbackData>): { isValid: boolean; errors: string[] } => {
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
};

/**
 * Example usage function for frontend components
 */
export const exampleFeedbackSubmission = async (
  overall: number,
  design: number,
  intuitive: number,
  rca: number,
  suggestions?: string,
  runbookFile?: File
): Promise<FeedbackSubmissionResult> => {
  try {
    // Prepare feedback data
    const feedbackData: FeedbackData = {
      overall,
      design,
      intuitive,
      rca,
      suggestions: suggestions || undefined
    };

    // Convert file to base64 if provided
    if (runbookFile) {
      const base64Data = await fileToBase64(runbookFile);
      feedbackData.runbook = base64Data;
    }

    // Validate before submission
    const validation = validateFeedbackData(feedbackData);
    if (!validation.isValid) {
      return {
        success: false,
        error: validation.errors.join(', ')
      };
    }

    // Submit feedback
    const result = await submitFeedbackToBackend(feedbackData);
    return result;

  } catch (error) {
    return {
      success: false,
      error: error instanceof Error ? error.message : 'Unknown error occurred'
    };
  }
};