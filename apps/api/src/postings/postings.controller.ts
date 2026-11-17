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

  // GET /postings   the newest postings, scored or not
  @Get()
  list(): Promise<JobPosting[]> {
    return this.postings.list();
  }

  // GET /postings/scored   the ranked list: scored postings, best first
  @Get('scored')
  listScored(): Promise<ScoredPostingView[]> {
    return this.postings.listScored();
  }

  // GET /postings/scored/408   one scored posting, with its description and
  // Claude's reasons. 404 when there's no such posting or it has no score.
  @Get('scored/:id')
  getScored(
    @Param('id', new ZodValidationPipe(postingIdSchema)) id: number,
  ): Promise<ScoredPostingDetailView> {
    return this.postings.getScored(id);
  }
}
