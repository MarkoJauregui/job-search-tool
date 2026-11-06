import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PostingsController } from './postings.controller.js';
import { PostingsService } from './postings.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [PostingsController],
  providers: [PostingsService],
  // The ingest module saves postings through this service.
  exports: [PostingsService],
})
export class PostingsModule {}
