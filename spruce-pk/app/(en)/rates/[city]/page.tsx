import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { Notice, PageHero } from '@/components/page-parts';
import { SampleRatesNotice } from '@/components/rate-table';
import { SaveButton } from '@/components/save-button';
import { majorCities } from '@/lib/cities';
import { getRates, rateGroups, rateItems } from '@/lib/rates';
import { ALL, cityName, getScope, priceText, rateScopes } from '@/lib/rate-view';

export const dynamicParams = false;
export const generateStaticParams = () => rateScopes.map((c) => ({ city: c.slug }));

type Props = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city } = await params;
  const scope = getScope(city);
  if (!scope) return {};
  return {
    title: `Market rates in ${scope.name}`,
    description: `Building material, solar and labour rates in ${scope.name}, with specification, date and source.`,
    alternates: { canonical: `/rates/${scope.slug}` },
  };
}

export default async function CityRatesPage({ params }: Props) {
  const { city } = await params;
  const scope = getScope(city);
  if (!scope) notFound();
  const isAll = scope.slug === ALL.slug;
  const rows = getRates(isAll ? {} : { city: scope.slug });
  const hasSample = rows.some((r) => r.sample);

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Market rates', href: '/rates' }, { label: scope.name }]}
        title={`Market rates in ${scope.name}`}
        intro={isAll ? 'Every rate item, with the cities that currently have a published figure.' : `Every rate item for ${scope.name}. Items without a published figure say so plainly.`}
      >
        <SaveButton href={`/rates/${scope.slug}`} title={`Market rates in ${scope.name}`} kind="Rates" />
      </PageHero>
      <div className="container page">
        {!rows.length && (
          <div style={{ marginBottom: 24 }}>
            <Notice warn>
              <strong>No rates are published for {scope.name} yet.</strong> The items below show what will be tracked. For current prices, <Link href="/quotes/new" style={{ textDecoration: 'underline', fontWeight: 600 }}>request a quote</Link> from local suppliers.
            </Notice>
          </div>
        )}
        {rateGroups.map((g) => (
          <section key={g.slug}>
            <h2>{g.name}</h2>
            <div className="table-wrap">
              <table className="data">
                <thead>
                  <tr>
                    <th scope="col">Item</th>
                    <th scope="col">Recorded per</th>
                    <th scope="col">{isAll ? 'Published figures' : 'Rate'}</th>
                    <th scope="col">Review cadence</th>
                  </tr>
                </thead>
                <tbody>
                  {rateItems.filter((r) => r.group === g.slug).map((item) => {
                    const obs = rows.filter((r) => r.item === item.slug);
                    return (
                      <tr key={item.slug}>
                        <td><Link href={`/rates/${scope.slug}/${item.slug}`}>{item.name}</Link></td>
                        <td>{item.unit}</td>
                        <td>
                          {obs.length ? (
                            obs.map((o) => (
                              <div key={`${o.city}-${o.spec}`}>
                                <strong>{priceText(o)}</strong>
                                {isAll ? ` — ${cityName(o.city)}` : ''} <span className="hint">({o.spec})</span>{' '}
                                {o.sample && <span className="tag sample">Sample</span>}
                              </div>
                            ))
                          ) : (
                            <span className="tag muted">Not published</span>
                          )}
                        </td>
                        <td>{item.cadence}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ))}
        {hasSample && <SampleRatesNotice />}

        <h2>Other cities</h2>
        <div className="chips">
          {!isAll && <Link className="chip" href="/rates/pakistan">All Pakistan</Link>}
          {majorCities.filter((c) => c.slug !== scope.slug).map((c) => (
            <Link className="chip" key={c.slug} href={`/rates/${c.slug}`}>{c.name}</Link>
          ))}
          <Link className="chip" href="/rates">All cities</Link>
        </div>
      </div>
    </>
  );
}
