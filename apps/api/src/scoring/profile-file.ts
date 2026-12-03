import { Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';

// As typed from the repo root, for the message below.
const PROFILE = 'apps/api/src/scoring/profile.md';
const EXAMPLE = 'apps/api/src/scoring/profile.example.md';

// profile.md sits next to this file in src/ and in dist/ (nest-cli.json copies
// it), so a path relative to this module works in both.
const PROFILE_URL = new URL('./profile.md', import.meta.url);

// No profile to score against. Like ClaudeSetupError, it would hit every
// posting the same way, so ScoringService stops the run on it.
export class ProfileSetupError extends Error {}

export function readProfile(file: URL): string {
  try {
    return readFileSync(file, 'utf8');
  } catch {
    throw new ProfileSetupError(
      `Can't read ${PROFILE}. Copy ${EXAMPLE} to ${PROFILE} and fill it in.`,
    );
  }
}

// The candidate the postings are scored for. The real file is git-ignored: it
// describes a real person. It's read on the first scoring call and not at
// startup, so only `pnpm score` needs it.
@Injectable()
export class ProfileFile {
  private text: string | undefined;

  read(): string {
    this.text ??= readProfile(PROFILE_URL);
    return this.text;
  }
}
