import { BadRequestException, type PipeTransform } from '@nestjs/common';
import type { z } from 'zod';
import { issueLines } from './zod-issues.js';

// Bad input becomes a 400 in the same shape Nest's own validation errors use.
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
