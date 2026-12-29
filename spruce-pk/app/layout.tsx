import type { Metadata, Viewport } from 'next';
import '@fontsource-variable/manrope/wght.css';
import '@fontsource-variable/inter/wght.css';
import './globals.css';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `${site.name} — ${site.tagline}`, template: `%s | ${site.name}` },
  description: site.description,
  applicationName: site.name,
  alternates: { canonical: '/', languages: { en: '/', ur: '/ur' } },
  openGraph: {
    type: 'website',
    siteName: site.name,
    title: `${site.name} — ${site.tagline}`,
    description: site.description,
    url: '/',
    images: [{ url: '/brand/og-cover.jpg', width: 1200, height: 630, alt: 'Spruce.pk — Find everything. Build anything.' }],
    locale: 'en_PK',
  },
  twitter: { card: 'summary_large_image', title: `${site.name} — ${site.tagline}`, description: site.description, images: ['/brand/og-cover.jpg'] },
  icons: {
    icon: [
      { url: '/favicon.ico', sizes: 'any' },
      { url: '/icons/icon-32.png', sizes: '32x32', type: 'image/png' },
      { url: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/icons/App_Icon_180_Light.png', sizes: '180x180' }],
  },
  robots: site.indexingEnabled ? { index: true, follow: true } : { index: false, follow: false },
};

export const viewport: Viewport = { themeColor: '#0E3D2B', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
