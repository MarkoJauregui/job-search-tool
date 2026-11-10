import { PRICE_PER_MILLION_TOKENS } from './scoring-config.js';

// Tokens one Claude call used. The four kinds are billed at different rates.
export interface TokenUsage {
  // Input not served from or written to the cache: mostly the posting.
  inputTokens: number;
  // Includes thinking, which is billed as output.
  outputTokens: number;
  // The cached system prompt and profile, read back at a discount.
  cacheReadTokens: number;
  // The first call writes the cache, at a premium.
  cacheWriteTokens: number;
}

export const NO_USAGE: TokenUsage = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
};

export function addUsage(a: TokenUsage, b: TokenUsage): TokenUsage {
  return {
    inputTokens: a.inputTokens + b.inputTokens,
    outputTokens: a.outputTokens + b.outputTokens,
    cacheReadTokens: a.cacheReadTokens + b.cacheReadTokens,
    cacheWriteTokens: a.cacheWriteTokens + b.cacheWriteTokens,
  };
}

export function estimateCostUsd(usage: TokenUsage): number {
  const price = PRICE_PER_MILLION_TOKENS;
  return (
    (usage.inputTokens * price.input +
      usage.outputTokens * price.output +
      usage.cacheWriteTokens * price.cacheWrite +
      usage.cacheReadTokens * price.cacheRead) /
    1_000_000
  );
}
