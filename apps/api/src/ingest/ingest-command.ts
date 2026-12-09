import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import type { IngestResult } from './ingest-result.js';

export async function runIngestCommand(
  ingest: (app: INestApplicationContext) => Promise<IngestResult[]>,
): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const results = await ingest(app);
    console.table(results);
    if (results.some((result) => result.error)) process.exitCode = 1;
  } finally {
    await app.close();
  }
}
