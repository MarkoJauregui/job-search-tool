import Link from 'next/link';

export function BackLink({ href }: { href: string }) {
  return (
    <Link
      href={href}
      // The list renders fresh on each request, so prefetching gains nothing.
      prefetch={false}
      className="-ml-1 inline-flex items-center gap-1.5 rounded-sm text-[0.9375rem] font-medium text-muted underline-offset-4 hover:text-ink hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ink"
    >
      <svg
        aria-hidden
        viewBox="0 0 12 12"
        className="size-3 fill-none stroke-current stroke-2"
      >
        <path d="M7.5 2.5 4 6l3.5 3.5" />
      </svg>
      Back to scored postings
    </Link>
  );
}
