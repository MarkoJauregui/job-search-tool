import { Injectable } from '@nestjs/common';
import { readFileSync } from 'node:fs';

// Repo-root paths, for the error message.
const PROFILE = 'apps/api/src/scoring/profile.md';
const EXAMPLE = 'apps/api/src/scoring/profile.example.md';

// nest-cli.json copies profile.md into dist/, so this works in src/ and dist/.
const PROFILE_URL = new URL('./profile.md', import.meta.url);

// Would fail every posting the same way, so ScoringService stops the run.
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

// profile.md is git-ignored (it describes a real person). Read lazily so only
// `pnpm score` needs it.
@Injectable()
export class ProfileFile {
  private text: string | undefined;

  read(): string {
    this.text ??= readProfile(PROFILE_URL);
    return this.text;
  }
}
