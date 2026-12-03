<!--
An example, about an invented candidate. Copy it to profile.md in this folder
(git-ignored) and replace every section with your own.

Sent to Claude as part of the scoring prompt. HTML comments like this one are
stripped first.

Leave contact details and salary out. Claude doesn't need them to judge fit.

The prompt (scoring-prompt.ts) and the pre-filter (prefilter-rules.ts) are
written for one candidate who works from Argentina. For anyone else, they
change too.

Edited profile.md? Bump PROMPT_VERSION in scoring-config.ts so postings get
rescored.
-->

# Candidate profile

## Who

Tomás, a backend-leaning software engineer in Córdoba, Argentina. Three years
at Acme Logistics (2023 – 2026): support engineer for the first year, then
backend developer on the shipment tracking API. Before that: a two-year
programming course at a technical institute and a year of freelance WordPress
sites.

## What he's looking for

- **Level:** mid-level. Judge the actual scope, not just the title.
- **Primary:** backend engineer on Node.js and TypeScript.
- **Secondary:** full-stack engineer, when most of the work is backend.
- **Adjacent:** data-heavy products such as logistics, payments or internal
  tools. Those domains are a plus when the role itself fits.
- **Must own something in production.** He wants a service he answers for, not
  only tickets handed to him.
- **Avoid:** frontend-only roles, QA automation, and support roles with an
  engineering title.

## Location: a hard requirement

He works fully remote from Córdoba (America/Argentina/Cordoba).

- **Eligible:** the posting names Argentina, or hires remote worldwide with no
  country list that leaves Argentina out.
- **Ineligible:** one country or region that isn't his, such as US-only or
  EU-only. On-site or hybrid anywhere outside Córdoba.
- **Unclear:** "LATAM" or "Americas" with no country list. Treat it as
  unconfirmed, not as eligible.
- He has no work visa for another country.

## Skills he can defend

TypeScript, Node.js, Fastify, PostgreSQL, Redis, REST API design, Jest, Docker,
GitHub Actions. Has shipped small React screens for internal tools. Has used
RabbitMQ and Terraform on a team that owned them.

## Known gaps

- Frontend: nothing beyond internal tools. No design system or accessibility
  work.
- Kubernetes: has deployed to a cluster other people ran, never operated one.
- Don't infer data engineering or ML experience from the logistics domain.

## Evidence

- Shipment tracking API: Fastify and PostgreSQL, about 40 endpoints. Wrote the
  webhook delivery, with retries and a table for the ones that never arrive.
- Cut the slowest report from 12 seconds to under 1 with two indexes and a
  rewritten join.
- Moved the nightly import from a cron script to a queue worker. A contributor,
  not the sole owner.
- A year on the on-call rota. Wrote four of the team's runbooks.
- A year answering customer tickets before joining the developers, so he writes
  error messages people can act on.
- Side project: a command-line tool that turns bank statement PDFs into a
  spreadsheet.
