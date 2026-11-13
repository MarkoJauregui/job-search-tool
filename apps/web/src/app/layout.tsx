import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Job search',
  description: 'Scored job postings and where each one stands.',
};

// The frame around every page. LayoutProps is a global type Next generates.
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en">
      <body className="bg-page text-ink antialiased">{children}</body>
    </html>
  );
}
