import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { issueLines } from './zod-issues.js';

// Checks one piece of a request (body, query or URL parameter) against a zod
// schema before the controller method runs. Bad input becomes a 400 that
// lists what's wrong, in the same shape Nest's own validation errors use.
//
//   @Body(new ZodValidationPipe(updatePipelineSchema)) body: UpdatePipelineInput
export class ZodValidationPipe<Output> implements PipeTransform<
  unknown,
  Output
> {
  constructor(private readonly schema: z.ZodType<Output>) {}

  transform(value: unknown): Output {
    const result = this.schema.safeParse(value);
    if (result.success) return result.data;
    throw new BadRequestException(issueLines(result.error));
  }
}
