import Anthropic, { type APIError } from '@anthropic-ai/sdk';
import { betaZodOutputFormat } from '@anthropic-ai/sdk/helpers/beta/zod';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { scoreOutputSchema } from './score-output.js';
import { MAX_TOKENS, SCORING_EFFORT, SCORING_MODEL } from './scoring-config.js';
import { addUsage, NO_USAGE, type TokenUsage } from './usage.js';

// The parts of Claude's reply the scorer needs. Keeping the SDK's types in
// this file means tests can fake this class without building SDK objects.
export interface ClaudeReply {
  // The JSON answer. Empty if Claude refused or wrote nothing.
  text: string;
  // end_turn when it finished normally. Also refusal, max_tokens, ...
  stopReason: string | null;
  // The model that answered. Not always SCORING_MODEL, see `fallbacks` below.
  model: string;
  usage: TokenUsage;
}

// A problem that would hit every posting the same way: no key, a wrong key,
// or a request the API rejects as malformed. ScoringService stops the run on
// this instead of recording the same failure for each posting.
export class ClaudeSetupError extends Error {}

// API errors that won't fix themselves on the next posting: a wrong key, no
// permission, a malformed request or no credit left (both 400), an unknown
// model (404). Rate limits, timeouts and 5xx errors could, and the SDK
// already retries those twice.
export function isSetupError(error: unknown): error is APIError {
  return (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError ||
    error instanceof Anthropic.BadRequestError ||
    error instanceof Anthropic.NotFoundError
  );
}

// The token counts every attempt reports, at the top level of `usage` and in
// each `usage.iterations` entry.
type AttemptUsage = Pick<
  Anthropic.Beta.BetaUsage,
  | 'input_tokens'
  | 'output_tokens'
  | 'cache_read_input_tokens'
  | 'cache_creation_input_tokens'
>;

// Tokens across every attempt in one request. Usually there's one. After a
// refusal fallback, the top-level numbers only cover the model that wrote the
// reply, and the refused attempt is only listed in `iterations`, so those get
// added up instead. Whether a refused attempt is billed depends on why it was
// refused, so after a fallback this is an upper bound.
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

// The only place that talks to the Claude API.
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
        // Constrains the reply to the score schema. Thinking is always on for
        // this model, and effort sets how much of it to do.
        output_config: {
          effort: SCORING_EFFORT,
          format: betaZodOutputFormat(scoreOutputSchema),
        },
        // If the safety filter wrongly refuses a posting (say, a security
        // engineering role), the API retries it on a fallback model it picks.
        // That's why the model is read back from the response.
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        // Cache the system prompt and profile. Every call reuses them.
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

  // Created on first use, not at startup, so the API server and the ingest
  // command keep working without a key. The key comes from the environment
  // only and is never logged.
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
