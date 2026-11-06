import { NestFactory } from '@nestjs/core';
import { AppModule } from '../app.module.js';
import { AshbyIngestService } from './ashby/ashby-ingest.service.js';

// Runs the Ashby ingest once and exits: `pnpm ingest:ashby`.
// Same modules as the API, but no HTTP server. That's what
// createApplicationContext gives you.
const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});

try {
  const results = await app.get(AshbyIngestService).ingestAll();
  console.table(results);
  // Non-zero exit if any board failed, so a broken run is easy to spot.
  if (results.some((result) => result.error)) process.exitCode = 1;
} finally {
  await app.close();
}
