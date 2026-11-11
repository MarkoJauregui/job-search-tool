import { AshbyIngestService } from './ashby/ashby-ingest.service.js';
import { runIngestCommand } from './ingest-command.js';

// Runs the Ashby ingest once and exits: `pnpm ingest:ashby`.
await runIngestCommand((app) => app.get(AshbyIngestService).ingestAll());
