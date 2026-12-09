'use server';

// Next turns each Server Action into a POST endpoint, so the browser still
// never talks to the Nest API itself.

import { refresh } from 'next/cache';
import { z } from 'zod';
import { callApi, failed, type Problem } from '@/lib/api';
import { PIPELINE_STATUSES, type PipelineStatus } from '@/lib/api-values';

// Checked despite the types: anyone can send the POST by hand with any values.
const statusChangeSchema = z.object({
  postingId: z.int().min(1),
  status: z.enum(PIPELINE_STATUSES),
});

export async function setPipelineStatus(
  postingId: number,
  status: PipelineStatus,
): Promise<{ ok: true } | Problem> {
  const change = statusChangeSchema.safeParse({ postingId, status });
  if (!change.success) {
    return failed("That isn't a status change the pipeline knows.");
  }

  const call = await callApi(`/pipeline/${change.data.postingId}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ status: change.data.status }),
  });
  if (!call.ok) {
    // The PATCH may have been saved anyway. Retrying is safe: the API adds no
    // history row when the status is unchanged.
    if (call.timedOut) {
      return failed(
        "The API didn't answer in time, so the change may still have been saved. Reload the page to see.",
      );
    }
    return call;
  }
  if (call.response.status === 404) {
    return failed(
      'This posting is no longer in the database. Reload the page.',
    );
  }
  if (!call.response.ok) {
    return failed(
      `The API answered ${call.response.status} and saved nothing. Its terminal shows why.`,
    );
  }

  // Next re-renders the list and sends it back in this same response, so no
  // second request is needed.
  refresh();
  return { ok: true };
}
