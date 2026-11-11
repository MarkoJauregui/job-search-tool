import { runIngestCommand } from './ingest-command.js';
import { IngestService } from './ingest.service.js';

// Runs every source once and exits: `pnpm ingest`.
await runIngestCommand((app) => app.get(IngestService).ingestAll());
