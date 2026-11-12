# Job Search Tool

Pulls job postings from public sources, has Claude score each one against my profile, and tracks my applications in one place.

Right now it's a Nest.js API with Postgres that pulls postings from Ashby job boards and Get on Board, and scores them with Claude.

```
apps/api             Nest.js API + Prisma
apps/web             Next.js dashboard (later)
docker-compose.yml   Postgres
```

## Setup

You need Node 22+, pnpm and Docker running.

```bash
pnpm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env
```

## Run it

Start Postgres. It listens on port 5433, and data persists in a Docker volume.

```bash
pnpm db:up
```

Apply migrations and generate the Prisma client:

```bash
pnpm db:migrate
```

Start the API on port 3001, with reload on save. It only answers on this machine (localhost), since it holds where I applied and has no auth yet:

```bash
pnpm dev
```

Check it:

```bash
curl localhost:3001/health
curl localhost:3001/postings
```

## Pull jobs

Every source at once:

```bash
pnpm ingest
```

It prints one row per board with how many postings came in. Safe to run again: postings already in the database get updated, not duplicated. If one board or one whole source fails, the others still run, the failed row shows the error, and the command exits with an error.

One source at a time:

```bash
pnpm ingest:ashby        # the companies in apps/api/src/ingest/ashby/ashby-boards.ts
pnpm ingest:getonboard   # the categories in apps/api/src/ingest/getonboard/getonboard-categories.ts
```

**Ashby** is one request per company board. Every listed job is saved.

**Get on Board** ([getonbrd.com](https://www.getonbrd.com), tech jobs in Latin America) is fetched through its [public API](https://www.getonbrd.com/api-doc.html), which is open to anyone and needs no key. Only remote jobs and jobs based in Argentina are saved. Most of the board is hybrid work in Santiago. The posting text is HTML there and is stored as plain text, with the job's seniority and salary (USD per month, when the company shares it) on the first lines. The seniority level also goes in its own column, which the scoring filter reads.

## Score postings with Claude

Needs `ANTHROPIC_API_KEY` in `apps/api/.env`. Postings first go through a cheap filter on title, seniority and location (`apps/api/src/scoring/prefilter-rules.ts`). Seniority is the level the source gives the job. Only Get on Board has one, and `senior` and `expert` are dropped. A posting with no description is dropped too, since Claude would have nothing to read. The ones that pass are scored against `apps/api/src/scoring/profile.md`, newest first, and saved to `job_scores`:

```bash
pnpm score --dry-run   # what would be scored, no Claude calls
pnpm score --limit 3   # score at most 3
pnpm score             # score up to 30, the cap per run
```

It prints the tokens used, an estimated cost, and the top 10. Postings already scored with the current `PROMPT_VERSION` (in `scoring-config.ts`) are skipped, so a rerun only scores new ones. Changed the profile or the prompt? Bump `PROMPT_VERSION` to rescore.

## Track applications

Each posting can have a pipeline status: `found`, `shortlisted`, `applied`, `interview`, `offer` or `rejected`. A posting nobody has touched counts as `found` and has no row. Every status change is kept with the day it happened.

```bash
# Everything tracked, or one status
curl localhost:3001/pipeline
curl "localhost:3001/pipeline?status=applied"

# Set the status of posting 408. changedOn is optional, defaults to today,
# and can't be in the future.
curl -X PATCH localhost:3001/pipeline/408 \
  -H 'content-type: application/json' \
  -d '{"status": "interview", "changedOn": "2026-11-10"}'

# Notes only. null clears them.
curl -X PATCH localhost:3001/pipeline/408 \
  -H 'content-type: application/json' \
  -d '{"notes": "Call on Friday"}'
```

Each entry comes back with its posting, its newest score and its history. Any status can follow any other.

To load applications sent before the tool existed, copy `apps/api/seed/applications.example.json` to `apps/api/seed/applications.json`, fill it in, and run:

```bash
pnpm seed:pipeline
```

`existing` lists postings already in the database, by `source` and `externalId`. `manual` lists postings from anywhere else. They're saved with source `manual` and the link as their id. The command only adds what's missing, so it's safe to run again. The real file is git-ignored.

## Tests

```bash
pnpm --filter api test
pnpm --filter api test:e2e
```

The e2e tests need Postgres running. They use a separate `jobsearch_test` database, created on the first run and wiped between tests, so your real data is never touched.

## Change the schema

Edit `apps/api/prisma/schema.prisma`, then run `pnpm db:migrate`. Prisma asks for a migration name.

## Stop

Stop Postgres and keep the data:

```bash
pnpm db:down
```

Stop Postgres and delete all the data:

```bash
docker compose down -v
```
