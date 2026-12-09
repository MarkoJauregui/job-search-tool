import { Controller, Get, Param } from '@nestjs/common';
import { ZodValidationPipe } from '../common/zod-validation.pipe.js';
import type { JobPosting } from '../generated/prisma/client.js';
import { postingIdSchema } from '../pipeline/pipeline.schema.js';
import {
  PostingsService,
  type ScoredPostingDetailView,
  type ScoredPostingView,
} from './postings.service.js';

@Controller('postings')
export class PostingsController {
  constructor(private readonly postings: PostingsService) {}

  @Get()
  list(): Promise<JobPosting[]> {
    return this.postings.list();
  }

  @Get('scored')
  listScored(): Promise<ScoredPostingView[]> {
    return this.postings.listScored();
  }

  @Get('scored/:id')
  getScored(
    @Param('id', new ZodValidationPipe(postingIdSchema)) id: number,
  ): Promise<ScoredPostingDetailView> {
    return this.postings.getScored(id);
  }
}
