import { AshbyIngestService } from './ashby/ashby-ingest.service.js';
import { runIngestCommand } from './ingest-command.js';

await runIngestCommand((app) => app.get(AshbyIngestService).ingestAll());
