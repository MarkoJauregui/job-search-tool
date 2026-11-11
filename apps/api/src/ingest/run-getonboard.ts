import { GetOnBoardIngestService } from './getonboard/getonboard-ingest.service.js';
import { runIngestCommand } from './ingest-command.js';

// Runs the Get on Board ingest once and exits: `pnpm ingest:getonboard`.
await runIngestCommand((app) => app.get(GetOnBoardIngestService).ingestAll());
