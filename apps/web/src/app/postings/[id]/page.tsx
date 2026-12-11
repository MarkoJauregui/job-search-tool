import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import type { ReactNode } from 'react';
import { setPipelineStatus } from '@/app/actions';
import { BackLink } from '@/components/back-link';
import { Fit, ScoreBox } from '@/components/score';
import { StatusSelect } from '@/components/status-select';
import { filtersHref, parseFilters } from '@/lib/filters';
import {
  APP_NAME,
  NOT_FOUND_TITLE,
  placeLabel,
  seniorityLabel,
  sourceLabel,
} from '@/lib/labels';
import {
  loadScoredPosting,
  parsePostingId,
  type ScoredPostingDetail,
} from '@/lib/scored-postings';

export async function generateMetadata({
  params,
}: PageProps<'/postings/[id]'>): Promise<Metadata> {
  // Without this, the browser swaps the not-found page's title for the
  // layout's once the page has loaded.
  const notFoundTitle = { title: NOT_FOUND_TITLE };
  const postingId = parsePostingId((await params).id);
  if (postingId === null) return notFoundTitle;
  const result = await loadScoredPosting(postingId);
  if (!result.ok) return {};
  if (!result.scored) return notFoundTitle;
  const { title, company } = result.scored.posting;
  return { title: `${title} at ${company} · ${APP_NAME}` };
}

export default async function PostingPage({
  params,
  searchParams,
}: PageProps<'/postings/[id]'>) {
  const postingId = parsePostingId((await params).id);
  if (postingId === null) notFound();

  // The list's filters ride along in the address only to build the link back.
  const backHref = filtersHref(parseFilters(await searchParams));
  const result = await loadScoredPosting(postingId);

  let content: ReactNode;
  if (!result.ok) {
    content = (
      <p
        role="alert"
        className="mt-8 max-w-prose border-l-4 border-fit-off bg-row-hover py-3 pr-4 pl-4"
      >
        {result.problem}
      </p>
    );
  } else if (!result.scored) {
    notFound();
  } else {
    content = <Posting scored={result.scored} />;
  }

  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
      <BackLink href={backHref} />
      {content}
    </main>
  );
}

function Posting({ scored }: { scored: ScoredPostingDetail }) {
  const { posting, latestScore, status } = scored;

  return (
    <article>
      <header className="mt-8 grid grid-cols-[4rem_1fr] gap-x-5 gap-y-4 sm:grid-cols-[4rem_1fr_auto] sm:gap-x-7">
        <ScoreBox value={latestScore.score} size="page" />
        <div className="min-w-0">
          <h1 className="text-[1.5rem] leading-[1.1] font-[780] tracking-[-0.02em] text-balance font-stretch-[118%] sm:text-[2.25rem]">
            {posting.title}
          </h1>
          <p className="mt-2 text-lg font-medium">{posting.company}</p>
        </div>
        <div className="col-start-2 sm:col-start-3 sm:row-start-1 sm:pt-1.5">
          <StatusSelect
            postingId={posting.id}
            postingName={`${posting.title} at ${posting.company}`}
            status={status}
            saveAction={setPipelineStatus}
          />
        </div>
      </header>

      <dl className="mt-10 grid grid-cols-2 gap-x-8 gap-y-5 border-y border-line py-6 sm:grid-cols-4">
        <Fact label="Location">{placeLabel(posting)}</Fact>
        <Fact label="Seniority">{seniorityLabel(posting.seniority)}</Fact>
        <Fact label="Source">
          <SourceName source={posting.source} url={posting.url} />
        </Fact>
        <Fact label="Fit">
          <Fit fit={latestScore.seniorityFit} />
        </Fact>
      </dl>

      <p className="mt-8">
        <a
          href={posting.url}
          target="_blank"
          rel="noreferrer"
          className="inline-block rounded-full bg-ink px-5 py-2 font-semibold text-page hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
        >
          Open the original posting
          <span className="sr-only"> (opens in a new tab)</span>
        </a>
      </p>

      <div className="mt-12 grid gap-x-12 gap-y-10 sm:grid-cols-2">
        <Points
          id="reasons"
          heading="Why this score"
          points={latestScore.reasons}
          whenEmpty="None given."
        />
        <Points
          id="gaps"
          heading="Missing skills"
          points={latestScore.gaps}
          whenEmpty="None found."
        />
      </div>

      <section aria-labelledby="description" className="mt-12">
        <SectionHeading id="description">Description</SectionHeading>
        {posting.description ? (
          // `anywhere` breaks a long URL instead of letting it widen the page
          // past a phone screen.
          <p className="mt-4 max-w-[70ch] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
            {posting.description}
          </p>
        ) : (
          <p className="mt-4 text-muted">
            The source sent no description for this posting.
          </p>
        )}
      </section>
    </article>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  );
}

// Himalayas' terms ask for it to be named as the source, with a visible link
// to the job on Himalayas. Its postings' url is that page.
function SourceName({ source, url }: { source: string; url: string }) {
  const name = sourceLabel(source);
  if (source !== 'himalayas') return name;
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="underline underline-offset-2 hover:opacity-80 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      {name} ↗<span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-lg font-bold font-stretch-[112%]">
      {children}
    </h2>
  );
}

function Points({
  id,
  heading,
  points,
  whenEmpty,
}: {
  id: string;
  heading: string;
  points: string[];
  whenEmpty: string;
}) {
  return (
    <section>
      <SectionHeading id={id}>{heading}</SectionHeading>
      {points.length === 0 ? (
        <p className="mt-4 text-muted">{whenEmpty}</p>
      ) : (
        <ul
          aria-labelledby={id}
          className="mt-4 list-disc space-y-2 pl-5 text-[0.9375rem] leading-relaxed marker:text-muted"
        >
          {points.map((point) => (
            <li key={point}>{point}</li>
          ))}
        </ul>
      )}
    </section>
  );
}
