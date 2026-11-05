# Job Search Tool

Pulls job postings from public sources, has Claude score each one against my profile, and tracks my applications in one place.

Right now it's only the backend skeleton: a Nest.js API, Postgres and one table.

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

## See a real row

The table starts empty. To add a test row:

```bash
docker compose exec postgres psql -U jobsearch -d jobsearch -c "INSERT INTO job_postings (source, external_id, company, title, url) VALUES ('manual', 'test-1', 'Acme', 'Full-Stack Engineer', 'https://example.com/jobs/1');"
```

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
