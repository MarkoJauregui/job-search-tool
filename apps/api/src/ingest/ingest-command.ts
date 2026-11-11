import type { INestApplicationContext } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import type { IngestResult } from './ingest-result.js';

// What every ingest command does: start the app, run one ingest, print the
// table, exit. Same modules as the API, but no HTTP server. That's what
// createApplicationContext gives you.
export async function runIngestCommand(
  ingest: (app: INestApplicationContext) => Promise<IngestResult[]>,
): Promise<void> {
  const app = await NestFactory.createApplicationContext(AppModule, {
    logger: ['error', 'warn'],
  });

  try {
    const results = await ingest(app);
    console.table(results);
    // Non-zero exit if anything failed, so a broken run is easy to spot.
    if (results.some((result) => result.error)) process.exitCode = 1;
  } finally {
    await app.close();
  }
}
