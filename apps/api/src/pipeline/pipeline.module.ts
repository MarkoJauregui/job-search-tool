import { Module } from '@nestjs/common';
import { PostingsModule } from '../postings/postings.module.js';
import { PrismaModule } from '../prisma/prisma.module.js';
import { PipelineSeedService } from './pipeline-seed.service.js';
import { PipelineController } from './pipeline.controller.js';
import { PipelineService } from './pipeline.service.js';

@Module({
  // PostingsModule: the seed saves hand-added postings through PostingsService.
  imports: [PrismaModule, PostingsModule],
  controllers: [PipelineController],
  providers: [PipelineService, PipelineSeedService],
})
export class PipelineModule {}
