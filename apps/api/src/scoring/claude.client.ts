import Anthropic, { type APIError } from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { scoreOutputSchema } from './score-output.js';
import { MAX_TOKENS, SCORING_EFFORT, SCORING_MODEL } from './scoring-config.js';
import { addUsage, NO_USAGE, type TokenUsage } from './usage.js';

// Keeps SDK types in this file, so tests can fake the client without them.
export interface ClaudeReply {
  // Empty if Claude refused or wrote nothing.
  text: string;
  stopReason: string | null;
  // Not always SCORING_MODEL, see `fallbacks` below.
  model: string;
  usage: TokenUsage;
}

// Would fail every posting the same way, so ScoringService stops the run.
export class ClaudeSetupError extends Error {}

// Errors that won't fix themselves on the next posting (400 includes no credit
// left). The SDK already retries rate limits, timeouts and 5xx twice.
export function isSetupError(error: unknown): error is APIError {
  return (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError ||
    error instanceof Anthropic.BadRequestError ||
    error instanceof Anthropic.NotFoundError
  );
}

type AttemptUsage = Pick<
  Anthropic.Beta.BetaUsage,
  | 'input_tokens'
  | 'output_tokens'
  | 'cache_read_input_tokens'
  | 'cache_creation_input_tokens'
>;

// After a refusal fallback, top-level usage only covers the final model, so
// `iterations` are summed. A refused attempt may not be billed: upper bound.
export function totalUsage(
  usage: AttemptUsage & { iterations: readonly AttemptUsage[] | null },
): TokenUsage {
  const attempts: readonly AttemptUsage[] = usage.iterations?.length
    ? usage.iterations
    : [usage];
  return attempts
    .map((attempt) => ({
      inputTokens: attempt.input_tokens,
      outputTokens: attempt.output_tokens,
      cacheReadTokens: attempt.cache_read_input_tokens ?? 0,
      cacheWriteTokens: attempt.cache_creation_input_tokens ?? 0,
    }))
    .reduce(addUsage, NO_USAGE);
}

@Injectable()
export class ClaudeClient {
  private anthropic?: Anthropic;

  constructor(private readonly config: ConfigService) {}

  async complete(system: string, user: string): Promise<ClaudeReply> {
    const response = await this.send(system, user);
    const text = response.content
      .flatMap((block) => (block.type === 'text' ? [block.text] : []))
      .join('');
    return {
      text,
      stopReason: response.stop_reason,
      model: response.model,
      usage: totalUsage(response.usage),
    };
  }

  private async send(system: string, user: string) {
    try {
      return await this.client().beta.messages.create({
        model: SCORING_MODEL,
        max_tokens: MAX_TOKENS,
        // Thinking is always on for this model; effort sets how much.
        output_config: {
          effort: SCORING_EFFORT,
          format: betaZodOutputFormat(scoreOutputSchema),
        },
        // If the safety filter wrongly refuses a posting (say, a security
        // role), the API retries on another model, so read the model back.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        // Every call reuses the system prompt and profile.
        system: [
          { type: 'text', text: system, cache_control: { type: 'ephemeral' } },
        ],
        messages: [{ role: 'user', content: user }],
      });
    } catch (error) {
      if (isSetupError(error)) {
        throw new ClaudeSetupError(
          `The Claude API rejected the request: ${error.message}`,
          { cause: error },
        );
      }
      throw error;
    }
  }

  // Lazy so the API server and ingest command run without a key. The key comes
  // from the environment only and is never logged.
  private client(): Anthropic {
    if (!this.anthropic) {
      const apiKey = this.config.get<string>('ANTHROPIC_API_KEY');
      if (!apiKey) {
        throw new ClaudeSetupError(
          'ANTHROPIC_API_KEY is not set. Add it to apps/api/.env',
        );
      }
      this.anthropic = new Anthropic({ apiKey });
    }
    return this.anthropic;
  }
}
