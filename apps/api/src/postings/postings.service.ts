import { Injectable } from '@nestjs/common';
import type { JobPosting } from '../generated/prisma/client.js';
import { PrismaService } from '../prisma/prisma.service.js';

// Hard cap until the list gets real pagination and filters.
const MAX_POSTINGS = 100;

@Injectable()
export class PostingsService {
  constructor(private readonly prisma: PrismaService) {}

  list(): Promise<JobPosting[]> {
    return this.prisma.jobPosting.findMany({
      orderBy: { createdAt: 'desc' },
      take: MAX_POSTINGS,
    });
  }
}
