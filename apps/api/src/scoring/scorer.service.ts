import { Injectable } from '@nestjs/common';
import { ClaudeClient } from './claude.client.js';
import {
  parseScoreOutput,
  ScoreOutputError,
  type ScoreOutput,
} from './score-output.js';
import { ProfileFile } from './profile-file.js';
import {
  buildPostingMessage,
  buildSystemPrompt,
  type PostingToScore,
} from './scoring-prompt.js';
import type { TokenUsage } from './usage.js';

export type { PostingToScore };

// Claude bills for a reply even when it's one we can't use.
export type ScoreAttempt =
  | { ok: true; output: ScoreOutput; model: string; usage: TokenUsage }
  | { ok: false; error: string; usage: TokenUsage };

// No database access: ScoringService picks postings and saves results.
@Injectable()
export class ScorerService {
  constructor(
    private readonly claude: ClaudeClient,
    private readonly profile: ProfileFile,
  ) {}

  // Network/API errors and a missing profile are thrown, not returned.
  async score(posting: PostingToScore): Promise<ScoreAttempt> {
    const reply = await this.claude.complete(
      buildSystemPrompt(this.profile.read()),
      buildPostingMessage(posting),
    );
    const { usage } = reply;

    // Before parsing: a refusal may not match the schema, and a max_tokens
    // reply is half a JSON object.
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
