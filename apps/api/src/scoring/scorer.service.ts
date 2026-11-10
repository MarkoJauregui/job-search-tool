import { Injectable } from '@nestjs/common';
import { ClaudeClient } from './claude.client.js';
import {
  parseScoreOutput,
  ScoreOutputError,
  type ScoreOutput,
} from './score-output.js';
import {
  buildPostingMessage,
  SYSTEM_PROMPT,
  type PostingToScore,
} from './scoring-prompt.js';
import type { TokenUsage } from './usage.js';

export type { PostingToScore };

// A failed attempt still carries its usage: Claude bills for a reply even
// when it's one we can't use.
export type ScoreAttempt =
  | { ok: true; output: ScoreOutput; model: string; usage: TokenUsage }
  | { ok: false; error: string; usage: TokenUsage };

// Scores one posting. Doesn't touch the database. ScoringService decides
// what to score and saves the results.
@Injectable()
export class ScorerService {
  constructor(private readonly claude: ClaudeClient) {}

  // Network and API errors (timeouts, a bad key) are thrown, not returned.
  async score(posting: PostingToScore): Promise<ScoreAttempt> {
    const reply = await this.claude.complete(
      SYSTEM_PROMPT,
      buildPostingMessage(posting),
    );
    const { usage } = reply;

    // Check why Claude stopped before parsing. A refusal may not match the
    // schema, and a reply cut off at max_tokens is half a JSON object.
    if (reply.stopReason === 'refusal') {
      return {
        ok: false,
        error: 'Claude declined to score this posting',
        usage,
      };
    }
    if (reply.stopReason === 'max_tokens') {
      return {
        ok: false,
        error: 'Claude hit the token limit before finishing',
        usage,
      };
    }

    try {
      return {
        ok: true,
        output: parseScoreOutput(reply.text),
        model: reply.model,
        usage,
      };
    } catch (error) {
      if (error instanceof ScoreOutputError) {
        return { ok: false, error: error.message, usage };
      }
      throw error;
    }
  }
}
