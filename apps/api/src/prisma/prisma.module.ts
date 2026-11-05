import { Module } from '@nestjs/common';
import { PrismaService } from './prisma.service.js';

@Module({
  providers: [PrismaService],
  // Without this, modules that import PrismaModule can't inject PrismaService.
  exports: [PrismaService],
})
export class PrismaModule {}
