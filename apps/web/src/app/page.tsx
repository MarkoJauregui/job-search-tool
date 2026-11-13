import { connection } from 'next/server';
import { ScoredPostingsTable } from '@/components/scored-postings-table';
import { loadScoredPostings, type ScoredPosting } from '@/lib/scored-postings';

// The ranked list. A Server Component: it asks the API on the server for
// every page load and sends finished HTML, so the browser never calls the API.
export default async function Home() {
  // Render on every request, whatever happens below. Without this, a build
  // with no API_URL never reaches the fetch, so Next saves the error message
  // as a static page and keeps serving it after .env is fixed.
  await connection();
  const result = await loadScoredPostings();

  return (
    <main className="mx-auto max-w-5xl px-5 py-10 sm:px-8 sm:py-14">
      <h1 className="text-3xl font-semibold tracking-tight">Scored postings</h1>
      {result.ok ? (
        <RankedList postings={result.postings} />
      ) : (
        <p role="alert" className="mt-3 max-w-prose">
          {result.problem}
        </p>
      )}
    </main>
  );
}

function RankedList({ postings }: { postings: ScoredPosting[] }) {
  if (postings.length === 0) {
    return (
      <p className="mt-3 max-w-prose text-muted">
        No scored postings yet. Pull jobs with &quot;pnpm ingest&quot;, then
        score them with &quot;pnpm score&quot;.
      </p>
    );
  }

  const count =
    postings.length === 1 ? '1 posting' : `${postings.length} postings`;
  return (
    <>
      <p className="mt-3 text-muted">{count}, best score first.</p>
      <ScoredPostingsTable postings={postings} />
    </>
  );
}
