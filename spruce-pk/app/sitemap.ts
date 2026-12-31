import type { MetadataRoute } from 'next';
import { calculatorCategories, calculators } from '@/lib/calculators/index.ts';
import { cities } from '@/lib/cities';
import { allSectionPaths } from '@/lib/nav';
import { rateScopes } from '@/lib/rate-view';
import { getRates } from '@/lib/rates';
import { site } from '@/lib/site';

/**
 * Indexable URLs. Rate item pages are listed only where a rate is actually published, so
 * search engines are not pointed at hundreds of empty city × material combinations.
 */
export default function sitemap(): MetadataRoute.Sitemap {
  const paths = new Set<string>([
    '/', '/ur', '/calculators', '/rates', '/cities', '/quotes/new', '/post-listing', '/help', '/safety',
    '/about', '/contact', '/partner', '/terms', '/privacy', '/listing-policy', '/refund-policy',
  ]);
  for (const c of calculatorCategories) paths.add(`/calculators/${c.slug}`);
  for (const c of calculators) paths.add(`/calculators/${c.category}/${c.slug}`);
  for (const s of rateScopes) paths.add(`/rates/${s.slug}`);
  for (const r of getRates().filter((x) => !x.sample)) paths.add(`/rates/${r.city}/${r.item}`);
  for (const c of cities) paths.add(`/cities/${c.slug}`);
  for (const p of allSectionPaths()) if (p.slug.length < 2) paths.add(['', p.section, ...p.slug].join('/'));
  return [...paths].map((p) => ({ url: `${site.url}${p === '/' ? '' : p}`, changeFrequency: 'weekly' as const, priority: p === '/' ? 1 : 0.6 }));
}
