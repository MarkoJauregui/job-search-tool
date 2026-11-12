import { z } from 'zod';
import { PIPELINE_STATUSES } from './pipeline-status.js';

export const MAX_NOTES_LENGTH = 5000;
// Postgres INTEGER tops out here. A bigger id can't exist, and Prisma would
// throw on it instead of finding nothing.
const MAX_POSTING_ID = 2_147_483_647;

export const pipelineStatusSchema = z.enum(PIPELINE_STATUSES);

// A calendar day, "2026-11-04". zod checks it's a real one.
export const calendarDateSchema = z.iso.date();

// The body of PATCH /pipeline/:postingId. strictObject: an unknown field is
// an error, so a typo like "note" doesn't get silently ignored.
export const updatePipelineSchema = z
  .strictObject({
    status: pipelineStatusSchema.optional(),
    // Blank notes and null both mean "no notes".
    notes: z
      .string()
      .trim()
      .max(MAX_NOTES_LENGTH)
      .transform((notes) => (notes === '' ? null : notes))
      .nullable()
      .optional(),
    // The day the status changed. Left out, it's today.
    changedOn: calendarDateSchema.optional(),
  })
  .refine((body) => body.status !== undefined || body.notes !== undefined, {
    message: 'Send a status, notes, or both',
  })
  .refine((body) => body.changedOn === undefined || body.status !== undefined, {
    message: 'changedOn only makes sense together with a status',
    path: ['changedOn'],
  });

export type UpdatePipelineInput = z.infer<typeof updatePipelineSchema>;

// The :postingId part of the URL. It arrives as text.
export const postingIdSchema = z.coerce
  .number()
  .int()
  .min(1)
  .max(MAX_POSTING_ID);

// The query string of GET /pipeline.
export const listPipelineQuerySchema = z.strictObject({
  status: pipelineStatusSchema.optional(),
});

export type ListPipelineQuery = z.infer<typeof listPipelineQuerySchema>;
