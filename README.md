# Job Search Tool

Pulls job postings from public sources, has Claude score each one against my profile, and tracks my applications in one place.

Right now it's a Nest.js API with Postgres that can pull postings from Ashby job boards.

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

Start the API on port 3001, with reload on save:

```bash
pnpm dev
```

Check it:

```bash
curl localhost:3001/health
curl localhost:3001/postings
```

## Pull jobs from Ashby

Fetches every company in `apps/api/src/ingest/ashby/ashby-boards.ts` and prints how many postings came in per company:

```bash
pnpm ingest:ashby
```

Safe to run again: postings already in the database get updated, not duplicated. It exits with an error if any board failed.

## Score postings with Claude

Needs `ANTHROPIC_API_KEY` in `apps/api/.env`. Postings first go through a cheap filter on title, seniority and location (`apps/api/src/scoring/prefilter-rules.ts`). Seniority is the level the source gives the job. Only Get on Board has one, and `senior` and `expert` are dropped. The ones that pass are scored against `apps/api/src/scoring/profile.md`, newest first, and saved to `job_scores`:

```bash
pnpm score --dry-run   # what would be scored, no Claude calls
pnpm score --limit 3   # score at most 3
pnpm score             # score up to 30, the cap per run
```

It prints the tokens used, an estimated cost, and the top 10. Postings already scored with the current `PROMPT_VERSION` (in `scoring-config.ts`) are skipped, so a rerun only scores new ones. Changed the profile or the prompt? Bump `PROMPT_VERSION` to rescore.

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
