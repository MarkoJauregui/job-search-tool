import type { Metadata } from 'next';
import { BackLink } from '@/components/back-link';
import { NOT_FOUND_TITLE } from '@/lib/labels';

export const metadata: Metadata = { title: NOT_FOUND_TITLE };

// Shown for an address this app has no page for, and when a page calls
// notFound(): a posting id that isn't a number, or that no scored posting
// has. Next answers with a 404 status.
export default function NotFound() {
  return (
    <main className="mx-auto max-w-6xl px-6 py-12 sm:px-10 sm:py-16">
      <BackLink href="/" />
      <h1 className="mt-8 text-[2.25rem] leading-[1.05] font-[780] tracking-[-0.02em] font-stretch-[118%] sm:text-[2.75rem]">
        Page not found
      </h1>
      <p className="mt-6 max-w-prose text-muted">
        Nothing is at this address. If it was a posting, it has no score yet or
        is no longer in the database.
      </p>
    </main>
  );
}
