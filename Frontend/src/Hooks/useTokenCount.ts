import { useMemo } from "react";
import { estimateTokens } from "../utils/estimateTokens";
import { AttachmentItem } from "./useAttachments";

export interface TokenInfo {
  totalTokens: number;
  maxTokens: number;
  remainingTokens: number;
  percentOfMax: number;
  isWarning: boolean;
  isOverLimit: boolean;
}

interface TokenCountArgs {
  composerText: string;
  attachments: AttachmentItem[];
  maxTokens: number;
}

export function useTokenCount({
  composerText,
  attachments,
  maxTokens,
}: TokenCountArgs): TokenInfo {
  return useMemo(() => {
    const composerTokens = estimateTokens(composerText);
    const attachmentTokens = attachments.reduce((total, attachment) => {
      if (attachment.status !== "ready" || !attachment.text) {
        return total;
      }
      return total + estimateTokens(attachment.text);
    }, 0);

    const totalTokens = composerTokens + attachmentTokens;
    const remainingTokens = Math.max(maxTokens - totalTokens, 0);
    const percentOfMax = maxTokens > 0 ? totalTokens / maxTokens : 0;
    const isOverLimit = totalTokens > maxTokens;
    const isWarning = !isOverLimit && percentOfMax >= 0.9;

    return {
      totalTokens,
      maxTokens,
      remainingTokens,
      percentOfMax,
      isWarning,
      isOverLimit,
    };
  }, [attachments, composerText, maxTokens]);
}
