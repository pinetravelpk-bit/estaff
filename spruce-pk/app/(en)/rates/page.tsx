import type { Metadata } from 'next';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { EmptyState, Notice, PageHero } from '@/components/page-parts';
import { RateTable, SampleRatesNotice } from '@/components/rate-table';
import { cities, majorCities } from '@/lib/cities';
import { getRates, rateGroups, rateItems } from '@/lib/rates';

export const metadata: Metadata = {
  title: 'Market rates for building materials, solar and labour',
  description: 'City-wise rates for cement, steel, bricks, sand, tiles, solar panels, inverters and labour in Pakistan, shown with specification, date and source.',
  alternates: { canonical: '/rates' },
};

export default function RatesPage() {
  const published = getRates();
  return (
    <>
      <PageHero
        crumbs={[{ label: 'Market rates' }]}
        title="Market rates"
        intro="Building material, solar and labour rates by city. Every published rate carries its specification, effective date and source."
      />
      <div className="container page">
        <h2>Choose a city</h2>
        <div className="chips">
          <Link className="chip" href="/rates/pakistan">All Pakistan</Link>
          {majorCities.map((c) => (
            <Link className="chip" key={c.slug} href={`/rates/${c.slug}`}>{c.name}</Link>
          ))}
        </div>
        <details style={{ marginTop: 12 }}>
          <summary className="more-link" style={{ cursor: 'pointer' }}>All {cities.length} cities</summary>
          <div className="chips" style={{ marginTop: 10 }}>
            {cities.map((c) => (
              <Link className="chip" key={c.slug} href={`/rates/${c.slug}`}>{c.name}</Link>
            ))}
          </div>
        </details>

        <h2>Published rates</h2>
        {published.length ? (
          <>
            <RateTable rows={published} />
            <SampleRatesNotice />
          </>
        ) : (
          <EmptyState
            title="No rates are published yet"
            actions={<Link className="btn btn-primary" href="/quotes/new">Request a supplier quote</Link>}
          >
            Rates appear here once an editor has recorded the specification, date and source. Until then, ask suppliers for a written quotation.
          </EmptyState>
        )}

        {rateGroups.map((g) => (
          <section key={g.slug}>
            <h2>{g.name}</h2>
            <div className="tiles">
              {rateItems.filter((r) => r.group === g.slug).map((r) => (
                <Link className="tile" key={r.slug} href={`/rates/pakistan/${r.slug}`}>
                  <span>{r.name}<small>{r.unit}</small></span>
                  <ArrowRight size={18} className="flip-rtl" aria-hidden="true" />
                </Link>
              ))}
            </div>
          </section>
        ))}

        <div style={{ marginTop: 34 }}>
          <Notice>
            <strong>How rates are handled.</strong> A rate is only shown when its item, unit, specification, city, effective date and source are recorded. Prices change quickly and vary by brand, grade and delivery distance — confirm with your supplier before you order.
          </Notice>
        </div>
      </div>
    </>
  );
}
