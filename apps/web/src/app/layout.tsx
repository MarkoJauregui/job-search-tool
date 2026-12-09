import type { Metadata } from 'next';
import { Archivo } from 'next/font/google';
import { APP_NAME } from '@/lib/labels';
import './globals.css';

export const metadata: Metadata = {
  title: APP_NAME,
  description: 'Scored job postings and where each one stands.',
};

// next/font self-hosts the font at build time, so the browser never asks
// Google. `wdth` is for the wide headline and scores.
const archivo = Archivo({
  subsets: ['latin'],
  axes: ['wdth'],
  variable: '--font-archivo',
});

// LayoutProps is a global type Next generates.
export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    <html lang="en" className={archivo.variable}>
      <body className="bg-page font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
