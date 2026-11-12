import { z } from 'zod';
import { issueLines } from '../common/zod-issues.js';
import { calendarDateSchema, MAX_NOTES_LENGTH } from './pipeline.schema.js';

// The file `pnpm seed:pipeline` reads: applications I sent before the tool
// could track them. It has two lists, because a posting is either already in
// the database or has to be added by hand.

const text = z.string().trim().min(1);

// What every application carries, whichever list it's in.
const application = {
  appliedOn: calendarDateSchema,
  notes: text.max(MAX_NOTES_LENGTH).optional(),
};

export const seedFileSchema = z.strictObject({
  // Postings an ingest already saved, found by their dedupe key.
  existing: z
    .array(z.strictObject({ source: text, externalId: text, ...application }))
    .default([]),
  // Postings from places with no fetcher. Saved with source "manual".
  manual: z
    .array(
      z.strictObject({
        company: text,
        title: text,
        // httpUrl, not url: the link ends up clickable in the UI.
        url: z.httpUrl(),
        location: text.optional(),
        locations: z.array(text).default([]),
        // The same three words the fetchers store and the pre-filter reads.
        workplaceType: z.enum(['Remote', 'Hybrid', 'OnSite']).optional(),
        ...application,
      }),
    )
    .default([]),
});

export type SeedFile = z.infer<typeof seedFileSchema>;

export function parseSeedFile(fileText: string): SeedFile {
  let json: unknown;
  try {
    json = JSON.parse(fileText);
  } catch {
    throw new Error('The seed file is not valid JSON');
  }

  const result = seedFileSchema.safeParse(json);
  if (!result.success) {
    const lines = issueLines(result.error).map((line) => `  ${line}`);
    throw new Error(`The seed file has problems:\n${lines.join('\n')}`);
  }
  return result.data;
}
