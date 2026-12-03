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

[How it works](#how-it-works) · [Quick start](#quick-start) · [Commands](#commands) · [Decisions](#decisions-worth-knowing) · [Usage guide](docs/usage.md) · [Roadmap](#roadmap)

</div>

I built this to run my own job search. It's a Nest.js API on Postgres with a Next.js dashboard. The API side is done: ingest, scoring and tracking. The dashboard has the ranked list, filters and a page for each posting. A pipeline board is next.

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

Pull some jobs, score a few, and open [localhost:3000](http://localhost:3000) for the ranked list:

```bash
pnpm ingest            # pull postings from every source
pnpm score --limit 3   # score three with Claude
```

Scoring needs two things, both git-ignored: an `ANTHROPIC_API_KEY` in `apps/api/.env`, and your own profile in `profile.md`. The example profile is about an invented candidate.

The API and the dashboard only answer on this machine (localhost), since they show where I applied and have no auth yet.

Every command in detail, the HTTP API and the tests are in the [usage guide](docs/usage.md).

## Commands

| Command | What it does |
|---|---|
| `pnpm db:up` / `pnpm db:down` | Start or stop Postgres in Docker. The data is kept |
| `pnpm db:migrate` | Apply migrations and generate the Prisma client |
| `pnpm dev` / `pnpm dev:web` | Start the API on port 3001, or the dashboard on port 3000 |
| `pnpm ingest` | Pull postings from every source |
| `pnpm score` | Score new postings with Claude. Takes `--dry-run` and `--limit N` |
| `pnpm seed:pipeline` | Load past applications from a JSON file |
| `pnpm --filter api test` | The API's unit tests. `test:e2e` runs the end-to-end ones, on their own database |
| `pnpm --filter web test` | The dashboard's tests |
| `pnpm -r lint` / `pnpm -r typecheck` | Lint and type-check both apps |

## Decisions worth knowing

- **Nothing from outside is trusted.** Job APIs, Claude's replies and HTTP requests are all checked with zod before they're used or saved.
- **Reruns are safe.** Postings dedupe on `(source, externalId)`, so a second ingest updates what's there.
- **One failure doesn't stop a run.** A bad job is skipped and logged. A failed board shows up as a row with its error while the others finish.
- **Cheap rules first, Claude second.** A free pre-filter drops most postings. Only the ones that pass are paid for.
- **Scores are versioned.** Each score is saved with its prompt version, and a test fails when the model, the prompt or the response schema changes without a bump.
- **The browser never calls the API.** Pages fetch on the server, and a status change goes through a Server Action. The API needs no CORS setup.
- **Tests never touch real data.** The e2e tests run on a separate database, and they refuse to wipe one whose name doesn't end in `_test`.

## Project layout

```
apps/api             Nest.js API
├── prisma/          schema and migrations
├── src/ingest/      one folder per source: ashby/ and getonboard/
├── src/scoring/     pre-filter, prompt, example profile and the Claude client
├── src/pipeline/    status, notes, history and the seed command
├── src/postings/    the GET /postings routes and the upsert that dedupes
└── test/            e2e tests against real Postgres
apps/web             Next.js dashboard
├── src/app/         pages, and the Server Action that saves a status
├── src/components/  the list, the filters, the score box and the status dropdown
└── src/lib/         the API call, checked with zod, the filters and display labels
docker-compose.yml   Postgres 18
```

## Sources and terms

I checked each source's terms before adding it.

- **Ashby:** the [public job posting API](https://developers.ashbyhq.com/docs/public-job-posting-api). No key needed.
- **Get on Board:** the [public API](https://www.getonbrd.com/api-doc.html), open to anyone. No key needed.
- **LinkedIn:** not scraped.

## Roadmap

- [ ] Dashboard: a pipeline board
- [ ] Docker Compose for the whole stack, and CI on every pull request
- [ ] Evals: label postings by hand and measure how often Claude agrees
- [ ] Deploy it, with auth in front of the API
- [ ] Add a job by hand from its link

## License

[MIT](LICENSE).
