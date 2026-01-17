import React from "react";
import { TokenInfo } from "../../../Hooks/useTokenCount";

interface TokenCounterProps {
  info: TokenInfo;
}

export const TokenCounter: React.FC<TokenCounterProps> = ({ info }) => {
  const { totalTokens, maxTokens, isWarning, isOverLimit, remainingTokens } =
    info;

  const textColor = isOverLimit
    ? "text-[#d6615c]"
    : isWarning
      ? "text-[#c48b2c]"
      : "text-[#7b6046]";

  return (
    <div
      className={`text-xs font-medium ${textColor}`}
      aria-live="polite"
      aria-atomic="true"
    >
      {totalTokens.toLocaleString()} / {maxTokens.toLocaleString()} tokens
      <span className="sr-only">
        {isOverLimit
          ? "Token limit exceeded."
          : `${remainingTokens.toLocaleString()} tokens remaining.`}
      </span>
    </div>
  );
};
