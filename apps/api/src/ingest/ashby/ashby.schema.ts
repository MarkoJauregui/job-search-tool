import { z } from 'zod';

// Only the fields we use. Zod drops the rest, so a field we ignore can change
// shape (the live API sends null where the docs promise booleans) without
// breaking ingest.
const ashbyJobSchema = z.object({
  id: z.string().min(1),
  title: z.string().min(1),
  location: z.string().nullish(),
  jobUrl: z.url(),
  descriptionPlain: z.string().nullish(),
  publishedAt: z.iso.datetime({ offset: true }).nullish(),
  isListed: z.boolean().nullish(),
});

const jobBoardSchema = z.object({
  jobs: z.array(ashbyJobSchema),
});

export type AshbyJob = z.infer<typeof ashbyJobSchema>;

// TypeScript types can't check what an outside API actually sends, so this
// validates at runtime and throws if the response isn't what we expect.
export function parseJobBoard(body: unknown): AshbyJob[] {
  return jobBoardSchema.parse(body).jobs;
}
