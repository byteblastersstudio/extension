export const DEFAULT_TOKEN_DIVISOR = 4;

/**
 * Estimates token usage by dividing character count by DEFAULT_TOKEN_DIVISOR.
 * Falls back to a minimum of 1 when the string contains characters.
 */
export function estimateTokens(text: string): number {
  if (!text) {
    return 0;
  }
  const tokens = Math.ceil(text.length / DEFAULT_TOKEN_DIVISOR);
  return tokens > 0 ? tokens : 0;
}
