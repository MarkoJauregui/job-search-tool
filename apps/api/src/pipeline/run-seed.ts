import { NestFactory } from '@nestjs/core';
import { readFile } from 'node:fs/promises';
import { parseArgs } from 'node:util';
import { AppModule } from '../app.module.js';
import { PipelineSeedService } from './pipeline-seed.service.js';
import { parseSeedFile, type SeedFile } from './seed-file.js';

// Marks the applications in a seed file as applied and exits:
// `pnpm seed:pipeline`. Safe to run again: it only adds what's missing.
//   pnpm seed:pipeline --file other.json    read another file
//
// The path is relative to apps/api, where pnpm runs this from. The real file
// is git-ignored: it says where I applied.
const DEFAULT_FILE = 'seed/applications.json';
const EXAMPLE_FILE = 'seed/applications.example.json';

const { values } = parseArgs({
  options: { file: { type: 'string', default: DEFAULT_FILE } },
});

async function readSeedFile(path: string): Promise<SeedFile> {
  let text: string;
  try {
    text = await readFile(path, 'utf8');
  } catch {
    throw new Error(
      `Can't read ${path}. Copy ${EXAMPLE_FILE} to ${DEFAULT_FILE} and fill it in.`,
    );
  }
  return parseSeedFile(text);
}

// Read and check the file before anything starts, so a typo in it gives one
// clear message and never a half-finished run.
let seedFile: SeedFile;
try {
  seedFile = await readSeedFile(values.file);
} catch (error) {
  console.error(error instanceof Error ? error.message : error);
  process.exit(1);
}

const app = await NestFactory.createApplicationContext(AppModule, {
  logger: ['error', 'warn'],
});

try {
  const results = await app.get(PipelineSeedService).seed(seedFile);
  console.table(results);
  // Non-zero exit if a posting couldn't be found, so it's easy to spot.
  if (results.some((result) => result.error)) process.exitCode = 1;
} finally {
  await app.close();
}
