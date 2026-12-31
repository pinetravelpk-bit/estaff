import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight, Search } from 'lucide-react';
import { EmptyState, Notice, PageHero } from '@/components/page-parts';
import { cities, getCity } from '@/lib/cities';
import { search } from '@/lib/search';

export const metadata: Metadata = {
  title: 'Search',
  description: 'Search Spruce.pk categories, calculators, market rates and cities.',
  alternates: { canonical: '/search' },
  robots: { index: false, follow: true },
};

const TYPES = [
  { value: '', label: 'Everything' },
  { value: 'property', label: 'Property' },
  { value: 'companies', label: 'Companies' },
  { value: 'shopping', label: 'Shopping' },
  { value: 'services', label: 'Services' },
  { value: 'calculators', label: 'Calculators' },
  { value: 'rates', label: 'Market rates' },
];

const first = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function SearchPage({ searchParams }: Props) {
  const sp = await searchParams;
  const q = first(sp.q).trim().slice(0, 100);
  const typeRaw = first(sp.type);
  const type = TYPES.some((t) => t.value === typeRaw) ? typeRaw : '';
  const city = getCity(first(sp.city));
  const results = search(q, type || undefined);

  return (
    <>
      <PageHero crumbs={[{ label: 'Search' }]} title={q ? `Results for “${q}”` : 'Search Spruce.pk'} intro="Find categories, calculators, market-rate items and cities." />
      <div className="container page">
        <form className="search-form" action="/search" method="get" role="search">
          <div className="field">
            <label htmlFor="s-q">Search for</label>
            <input id="s-q" type="search" name="q" defaultValue={q} maxLength={100} placeholder="e.g. cement, 5 marla, solar, architects" />
          </div>
          <div className="field">
            <label htmlFor="s-type">In</label>
            <select id="s-type" name="type" defaultValue={type}>
              {TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="s-city">City</label>
            <select id="s-city" name="city" defaultValue={city?.slug ?? ''}>
              <option value="">All Pakistan</option>
              {cities.map((c) => <option key={c.slug} value={c.slug}>{c.name}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" style={{ minHeight: 46 }}><Search size={18} aria-hidden="true" /> Search</button>
        </form>

        <div style={{ marginTop: 26 }}>
          {!q ? (
            <EmptyState title="What are you looking for?" actions={<><Link className="btn btn-outline" href="/calculators">Calculators</Link><Link className="btn btn-outline" href="/rates">Market rates</Link><Link className="btn btn-outline" href="/cities">Cities</Link></>}>
              Type a keyword above. Search covers every category, calculator, rate item and city on the site.
            </EmptyState>
          ) : results.length ? (
            <>
              <p className="calc-meta" role="status" style={{ marginBottom: 12 }}>
                {results.length === 60 ? 'Showing the first 60 matches' : `${results.length} ${results.length === 1 ? 'match' : 'matches'}`}
                {type ? ` in ${TYPES.find((t) => t.value === type)!.label}` : ''}.
              </p>
              <div className="search-results">
                {results.map((r) => (
                  <Link className="result-item" key={r.href} href={r.href}>
                    <ArrowRight size={18} className="flip-rtl" aria-hidden="true" />
                    <span>
                      <span className="t">{r.title}</span>
                      <span className="d" style={{ display: 'block' }}>{r.desc}</span>
                    </span>
                    <span className="tag">{r.kind}</span>
                  </Link>
                ))}
              </div>
            </>
          ) : (
            <EmptyState title={`No matches for “${q}”`} actions={<>{type && <Link className="btn btn-primary" href={`/search?q=${encodeURIComponent(q)}`}>Search everything</Link>}<Link className="btn btn-outline" href="/quotes/new">Request a quote</Link></>}>
              Check the spelling or try a broader word such as “cement”, “plot” or “solar”.
            </EmptyState>
          )}
        </div>

        <div style={{ marginTop: 26 }}>
          <Notice>
            <strong>About these results.</strong> Search finds categories and tools. Individual listings are not shown because none are published yet
            {city ? <>; you can still <Link href={`/cities/${city.slug}`} style={{ textDecoration: 'underline', fontWeight: 600 }}>browse {city.name}</Link></> : ''}.
          </Notice>
        </div>
      </div>
    </>
  );
}
