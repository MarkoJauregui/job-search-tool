```
     _         _         ____                           _         _____              _
    | |  ___  | |__     / ___|   ___   __ _  _ __  ___ | |__     |_   _|___    ___  | |
 _  | | / _ \ | '_ \    \___ \  / _ \ / _` || '__|/ __|| '_ \      | | / _ \  / _ \ | |
| |_| || (_) || |_) |    ___) ||  __/| (_| || |  | (__ | | | |     | || (_) || (_) || |
 \___/  \___/ |_.__/    |____/  \___| \__,_||_|   \___||_| |_|     |_| \___/  \___/ |_|
```

<div align="center">

**Pulls job postings from public sources, has Claude score each one against my profile, and tracks my applications in one place.**

![TypeScript 6](https://img.shields.io/badge/TypeScript-6-3178C6?logo=typescript&logoColor=white)
![NestJS 12](https://img.shields.io/badge/NestJS-12-E0234E?logo=nestjs&logoColor=white)
![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs&logoColor=white)
![Prisma 7](https://img.shields.io/badge/Prisma-7-2D3748?logo=prisma&logoColor=white)
![PostgreSQL 18](https://img.shields.io/badge/PostgreSQL-18-4169E1?logo=postgresql&logoColor=white)
![Vitest 4](https://img.shields.io/badge/Vitest-4-6E9F18?logo=vitest&logoColor=white)
![pnpm 10](https://img.shields.io/badge/pnpm-10-F69220?logo=pnpm&logoColor=white)
![Scored by Claude](https://img.shields.io/badge/scored_by-Claude-D97757?logo=claude&logoColor=white)

[How it works](#how-it-works) · [Quick start](#quick-start) · [Commands](#commands) · [API](#api) · [Decisions](#decisions-worth-knowing) · [Roadmap](#roadmap)

</div>

I built this to run my own job search. Today it's a Nest.js API with Postgres, and the first page of a Next.js dashboard: the ranked list.

## How it works

```
 Ashby boards        Get on Board
       │                   │
       └─────────┬─────────┘
                 ▼
        ┌─────────────────┐
        │      ingest     │  every job checked with zod, bad ones skipped
        └────────┬────────┘
                 ▼
        ┌─────────────────┐
        │     Postgres    │  one row per (source, externalId), reruns update
        └────────┬────────┘
                 ▼
        ┌─────────────────┐
        │    pre-filter   │  title, seniority and location rules, no cost
        └────────┬────────┘
                 ▼
        ┌─────────────────┐
        │   Claude score  │  0 to 100 with reasons and gaps, about 2¢ each
        └────────┬────────┘
                 ▼
        ┌─────────────────┐
        │     pipeline    │  found → shortlisted → applied → interview → offer
        └────────┬────────┘
                 ▼
        ┌─────────────────┐
        │    dashboard    │  the ranked list, with each posting's status
        └─────────────────┘
```

| Piece | Status | What's there |
|---|---|---|
| Ingest | ✅ | Ashby company boards and Get on Board, in one command |
| Store | ✅ | Postgres with Prisma. Running an ingest twice never duplicates a posting |
| Score | ✅ | Claude returns a score, reasons and gaps as structured output |
| Track | ✅ | A pipeline status per posting, with notes and a dated history |
| UI | 🚧 | Next.js dashboard. The ranked list is in, with filters by status and minimum score, and each row's status can be set from it. Each posting has its own page, with Claude's reasons and the description. The pipeline board is next |

## Quick start

You need Node 22+, pnpm and Docker running.

```bash
pnpm install
cp .env.example .env
cp apps/api/.env.example apps/api/.env
cp apps/web/.env.example apps/web/.env
cp apps/api/src/scoring/profile.example.md apps/api/src/scoring/profile.md

pnpm db:up        # Postgres on port 5433, data kept in a Docker volume
pnpm db:migrate   # apply migrations and generate the Prisma client
pnpm dev          # API on port 3001, with reload on save
pnpm dev:web      # dashboard on port 3000, in a second terminal
```

`profile.md` is the candidate Claude scores postings for. The example is about an invented one, so replace it with your own before running `pnpm score`. The file is git-ignored.

Check the API, then pull some jobs:

```bash
curl localhost:3001/health
pnpm ingest
curl localhost:3001/postings
```

Then open [localhost:3000](http://localhost:3000) for the ranked list. The links above it filter by status and by minimum score. The filters are part of the address (`/?status=applied&minScore=60`), so a filtered view can be reloaded or bookmarked.

The API and the dashboard only answer on this machine (localhost), since they show where I applied and have no auth yet.

## Commands

| Command | What it does |
|---|---|
| `pnpm db:up` | Start Postgres in Docker |
| `pnpm db:migrate` | Apply migrations and generate the Prisma client |
| `pnpm dev` | Start the API on port 3001 |
| `pnpm dev:web` | Start the dashboard on port 3000 |
| `pnpm ingest` | Pull postings from every source |
| `pnpm ingest:ashby` | Pull from Ashby only |
| `pnpm ingest:getonboard` | Pull from Get on Board only |
| `pnpm score` | Score new postings with Claude. Takes `--dry-run` and `--limit N` |
| `pnpm seed:pipeline` | Load past applications from a JSON file |
| `pnpm --filter api test` | The API's unit tests |
| `pnpm --filter api test:e2e` | The API's end-to-end tests, on their own database |
| `pnpm --filter web test` | The dashboard's tests |
| `pnpm -r lint` and `pnpm -r typecheck` | Lint and type-check both apps |
| `pnpm db:down` | Stop Postgres and keep the data |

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

It prints the tokens used, an estimated cost, and the top 10. Postings already scored with the current `PROMPT_VERSION` (in `scoring-config.ts`) are skipped, so a rerun only scores new ones. Changed the profile or the prompt? Bump `PROMPT_VERSION` to rescore.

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

## Project layout

```
apps/api
├── prisma/          schema and migrations
├── seed/            example file for `pnpm seed:pipeline`
├── src/
│   ├── common/      the zod validation pipe
│   ├── health/      GET /health
│   ├── ingest/      one folder per source: ashby/ and getonboard/
│   ├── pipeline/    status, notes, history and the seed command
│   ├── postings/    the GET /postings routes and the upsert that dedupes
│   ├── prisma/      the database connection
│   └── scoring/     pre-filter, prompt, example profile and the Claude client
└── test/            e2e tests against real Postgres
apps/web
├── src/
│   ├── app/         pages, and the Server Action that saves a status
│   ├── components/  the list, the filters, the score box and the status dropdown
│   └── lib/         the API call, checked with zod, the filters and display labels
└── test/            a stand-in for the API, used by the tests
docker-compose.yml   Postgres 18
```

## Decisions worth knowing

- **Nothing from outside is trusted.** Job APIs, Claude's replies and HTTP requests are all checked with zod before they're used or saved. TypeScript types can't check data that arrives at runtime.
- **Reruns are safe.** Postings dedupe on `(source, externalId)`. A second ingest updates what's there, and it only overwrites the columns the source owns.
- **One failure doesn't stop a run.** A bad job is skipped and logged. A failed board, or a whole failed source, shows up as a row with its error while the others finish.
- **Cheap rules first, Claude second.** The pre-filter costs nothing and drops most postings. Only the ones that pass are paid for.
- **Scores are versioned.** Each score is saved with its prompt version. A test fails when the model, the prompt or the response schema changes, as a reminder to bump the version. It can't see the profile, which is git-ignored, so that bump is by hand.
- **History is kept by day.** A status change stores the day it happened, so an application sent last week can be logged today.
- **The browser never calls the API.** Dashboard pages fetch on the server and send finished HTML, and a status change goes through a Server Action, which also runs on the server. The API's address stays out of the browser, and the API needs no CORS setup.
- **A status can't be saved twice by accident.** The dropdown turns itself off while a change is being saved.
- **A filter is an address.** The ranked list's filters are plain links, so Back and reload work and no filter code runs in the browser. A value the address shouldn't have is ignored. A posting whose status changes leaves a list it no longer matches, so the list always shows what its address says.
- **Tests never touch real data.** The e2e tests run on a separate database, and they refuse to wipe one whose name doesn't end in `_test`.

## Sources and terms

I checked each source's terms before adding it.

- **Ashby:** the [public job posting API](https://developers.ashbyhq.com/docs/public-job-posting-api). No key needed.
- **Get on Board:** the [public API](https://www.getonbrd.com/api-doc.html), open to anyone. No key needed.
- **LinkedIn:** not scraped.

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

## Roadmap

- [x] Dashboard: the ranked list
- [x] Dashboard: set a posting's status from the list
- [x] Dashboard: filter the list by status and minimum score
- [x] Dashboard: a page for each posting
- [ ] Dashboard: a pipeline board
- [ ] Docker Compose for the whole stack, and CI on every pull request
- [ ] Evals: label postings by hand and measure how often Claude agrees
- [ ] Deploy it, with auth in front of the API
- [ ] Add a job by hand from its link

## License

None yet. This is a personal project.
