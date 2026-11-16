import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import { APP_NAME } from '@/lib/labels';
import './globals.css';

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'Scored job postings and where each one stands.',
};

// next/font downloads the font when the app is built and serves it from
// this app, so the browser never asks Google for it. `wdth` adds Archivo's
// width axis: the headline and the scores use its wide end.
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
});

// The frame around every page. LayoutProps is a global type Next generates.
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="bg-page font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
