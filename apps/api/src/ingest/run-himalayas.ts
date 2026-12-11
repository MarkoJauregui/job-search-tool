import { HimalayasIngestService } from './himalayas/himalayas-ingest.service.js';
import { runIngestCommand } from './ingest-command.js';

await runIngestCommand((app) => app.get(HimalayasIngestService).ingestAll());
