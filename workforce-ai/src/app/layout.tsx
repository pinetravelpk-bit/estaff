import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';

const indexable = process.env.SITE_INDEXING_ENABLED === 'true';

export const metadata: Metadata = {
  metadataBase: new URL(process.env.APP_URL ?? 'http://localhost:3000'),
  title: { default: 'Workforce AI — role-based AI employees for your business', template: '%s · Workforce AI' },
  description:
    'Create AI employees that answer from your approved business knowledge, capture leads and appointment requests, and ask a person before anything sensitive happens.',
  // Previews and local installs stay out of search engines unless explicitly enabled.
  robots: indexable ? { index: true, follow: true } : { index: false, follow: false },
  icons: { icon: '/favicon.svg' },
};

export const viewport: Viewport = { themeColor: '#15171c', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
