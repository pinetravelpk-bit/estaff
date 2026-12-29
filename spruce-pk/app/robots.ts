import type { MetadataRoute } from 'next';
import { site } from '@/lib/site';

/** Crawling stays blocked until the owner sets SITE_INDEXING_ENABLED=true on production. */
export default function robots(): MetadataRoute.Robots {
  if (!site.indexingEnabled) return { rules: [{ userAgent: '*', disallow: '/' }] };
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/search', '/saved', '/login', '/register'] }],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
