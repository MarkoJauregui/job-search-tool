import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PostingsController } from './postings.controller.js';
import { PostingsService } from './postings.service.js';

@Module({
  imports: [PrismaModule],
  controllers: [PostingsController],
  providers: [PostingsService],
  exports: [PostingsService],
})
export class PostingsModule {}
