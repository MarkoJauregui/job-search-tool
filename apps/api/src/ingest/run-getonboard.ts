import { GetOnBoardIngestService } from './getonboard/getonboard-ingest.service.js';
import { runIngestCommand } from './ingest-command.js';

await runIngestCommand((app) => app.get(GetOnBoardIngestService).ingestAll());
