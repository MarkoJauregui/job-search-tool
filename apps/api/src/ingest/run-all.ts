import { runIngestCommand } from './ingest-command.js';
import { IngestService } from './ingest.service.js';

await runIngestCommand((app) => app.get(IngestService).ingestAll());
