import { Controller, Get } from '@nestjs/common';
import type { JobPosting } from '../generated/prisma/client.js';
import { PostingsService, type ScoredPostingView } from './postings.service.js';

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
}
