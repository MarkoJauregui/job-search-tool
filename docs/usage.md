# Usage guide

Every command in detail, the HTTP API and the tests. For the overview and the setup, see the [README](../README.md).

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

Needs `ANTHROPIC_API_KEY` in `apps/api/.env`, and a profile in `apps/api/src/scoring/profile.md`. That file is git-ignored, because it describes a real person. Copy `profile.example.md` from the same folder and fill it in. Without it, `pnpm score` stops with a message that says so, before any Claude call.

Postings first go through a cheap filter on title, seniority and location (`apps/api/src/scoring/prefilter-rules.ts`). Seniority is the level the source gives the job. Only Get on Board has one, and `senior` and `expert` are dropped. A posting with no description is dropped too, since Claude would have nothing to read. The ones that pass are scored against the profile, newest first, and saved to `job_scores`:

```bash
pnpm score --dry-run   # what would be scored, no Claude calls
pnpm score --limit 3   # score at most 3
pnpm score             # score up to 30, the cap per run
```

It prints the tokens used, an estimated cost, and the top 10. Postings already scored with the current `PROMPT_VERSION` (in `scoring-config.ts`) are skipped, so a rerun only scores new ones. Changed the profile or the prompt? Bump `PROMPT_VERSION` to rescore. A test fails as a reminder when the model, the prompt or the response schema changes. It can't see the profile, which is git-ignored, so that bump is by hand.

## Track applications

Each posting can have a pipeline status: `found`, `shortlisted`, `applied`, `interview`, `offer` or `rejected`. A posting nobody has touched counts as `found` and has no row. Every status change is kept with the day it happened.

The quick way is the dashboard: pick a status in a row's Status column, and it's saved with today's date. The same over HTTP, which can also backdate a change and set notes:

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

## The dashboard

Open [localhost:3000](http://localhost:3000) for the ranked list. The links above it filter by status and by minimum score. The filters are part of the address (`/?status=applied&minScore=60`), so a filtered view can be reloaded or bookmarked.

- **A status can't be saved twice by accident.** The dropdown turns itself off while a change is being saved.
- **A filter is an address.** The ranked list's filters are plain links, so Back and reload work and no filter code runs in the browser. A value the address shouldn't have is ignored. A posting whose status changes leaves a list it no longer matches, so the list always shows what its address says.
- **History is kept by day.** A status change stores the day it happened, so an application sent last week can be logged today.

## API

| Method | Path | What it does |
|---|---|---|
| `GET` | `/health` | Runs a real query against the database. 503 when it's down |
| `GET` | `/postings` | The newest 100 postings |
| `GET` | `/postings/scored` | The ranked list: every scored posting, best first, with its pipeline status |
| `GET` | `/postings/scored/:id` | One scored posting, with its description and Claude's reasons and gaps. 404 when it has no score |
| `GET` | `/pipeline` | Tracked postings, each with its newest score and history. `?status=` filters |
| `PATCH` | `/pipeline/:postingId` | Set the status, the notes, or both |

Bad input gets a 400 that names the field. An unknown posting gets a 404.

## Tests

```bash
pnpm --filter api test
pnpm --filter api test:e2e
pnpm --filter web test
```

The e2e tests need Postgres running. They use a separate `jobsearch_test` database, created on the first run and wiped between tests, so your real data is never touched.

The dashboard's tests need nothing running. A stand-in answers for the API.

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
