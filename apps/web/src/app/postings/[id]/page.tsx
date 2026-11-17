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

// The tab title names the posting, "Full-Stack Developer at Blueworks CRM ·
// Job search", so several postings open in tabs can be told apart.
export async function generateMetadata({
  params,
}: PageProps<'/postings/[id]'>): Promise<Metadata> {
  // The page below answers "not found" in the same two cases. Its title is
  // set here too: without it, the browser swaps the not-found page's title
  // for the layout's once the page has loaded.
  const notFoundTitle = { title: NOT_FOUND_TITLE };
  const postingId = parsePostingId((await params).id);
  if (postingId === null) return notFoundTitle;
  const result = await loadScoredPosting(postingId);
  // No API: the layout's title stays.
  if (!result.ok) return {};
  if (!result.scored) return notFoundTitle;
  const { title, company } = result.scored.posting;
  return { title: `${title} at ${company} · ${APP_NAME}` };
}

// One scored posting: /postings/408. A Server Component, like the list. The
// [id] folder name makes Next hand the page that part of the address.
export default async function PostingPage({
  params,
  searchParams,
}: PageProps<'/postings/[id]'>) {
  const postingId = parsePostingId((await params).id);
  // notFound() stops the page here and shows not-found.tsx, with a 404.
  if (postingId === null) notFound();

  // The filters of the list this page was opened from, if any. They ride
  // along in the address (/postings/408?status=applied) only to build the
  // link back.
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
    // The API has no scored posting with this id.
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
      {/* The same three parts as a row of the list, bigger: the score box,
          the title, and the status. On a phone the status goes under the
          title. */}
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
        <Fact label="Source">{sourceLabel(posting.source)}</Fact>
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
          // The description is plain text. pre-line keeps its line breaks,
          // and `anywhere` breaks a long web address instead of letting it
          // push the page wider than a phone.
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

// One labeled fact about the posting.
function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-[0.8125rem] text-muted">{label}</dt>
      <dd className="mt-1 font-medium">{children}</dd>
    </div>
  );
}

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="text-lg font-bold font-stretch-[112%]">
      {children}
    </h2>
  );
}

// Claude's reasons, or the missing skills: a heading and a list under it.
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
