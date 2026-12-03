import { Module } from '@nestjs/common';
import { PrismaModule } from '../prisma/prisma.module.js';
import { ClaudeClient } from './claude.client.js';
import { ProfileFile } from './profile-file.js';
import { ScorerService } from './scorer.service.js';
import { ScoringService } from './scoring.service.js';

@Module({
  imports: [PrismaModule],
  providers: [ClaudeClient, ProfileFile, ScorerService, ScoringService],
})
export class ScoringModule {}
