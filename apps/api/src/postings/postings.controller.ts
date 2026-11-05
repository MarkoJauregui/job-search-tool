import { Controller, Get } from '@nestjs/common';
import type { JobPosting } from '../generated/prisma/client.js';
import { PostingsService } from './postings.service.js';

@Controller('postings')
export class PostingsController {
  constructor(private readonly postings: PostingsService) {}

  @Get()
  list(): Promise<JobPosting[]> {
    return this.postings.list();
  }
}
