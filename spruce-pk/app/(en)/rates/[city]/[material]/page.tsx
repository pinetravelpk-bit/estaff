import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { EmptyState, Notice, PageHero } from '@/components/page-parts';
import { RateTable, SampleRatesNotice } from '@/components/rate-table';
import { SaveButton } from '@/components/save-button';
import { majorCities } from '@/lib/cities';
import { getCalculator } from '@/lib/calculators/index.ts';
import { calculatorsForRate } from '@/lib/links';
import { getRateItem, getRates, rateGroups, rateItems } from '@/lib/rates';
import { ALL, getScope, rateScopes } from '@/lib/rate-view';

export const dynamicParams = false;
export const generateStaticParams = () => rateScopes.flatMap((c) => rateItems.map((r) => ({ city: c.slug, material: r.slug })));

type Props = { params: Promise<{ city: string; material: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city, material } = await params;
  const scope = getScope(city);
  const item = getRateItem(material);
  if (!scope || !item) return {};
  return {
    title: `${item.name} rate in ${scope.name}`,
    description: `${item.name} rate in ${scope.name}, recorded ${item.unit}, with specification, effective date and source.`,
    alternates: { canonical: `/rates/${scope.slug}/${item.slug}` },
  };
}

export default async function RateItemPage({ params }: Props) {
  const { city, material } = await params;
  const scope = getScope(city);
  const item = getRateItem(material);
  if (!scope || !item) notFound();
  const isAll = scope.slug === ALL.slug;
  const rows = getRates(isAll ? { item: item.slug } : { item: item.slug, city: scope.slug });
  const elsewhere = isAll ? [] : getRates({ item: item.slug }).filter((r) => r.city !== scope.slug);
  const group = rateGroups.find((g) => g.slug === item.group)!;
  const tools = calculatorsForRate(item.slug).map((s) => getCalculator(s)!).filter(Boolean);
  const href = `/rates/${scope.slug}/${item.slug}`;
  const title = `${item.name} rate in ${scope.name}`;

  return (
    <>
      <PageHero
        crumbs={[{ label: 'Market rates', href: '/rates' }, { label: scope.name, href: `/rates/${scope.slug}` }, { label: item.name }]}
        title={title}
        intro={`Recorded ${item.unit}. ${group.name} · review cadence: ${item.cadence.toLowerCase()}.`}
      >
        <SaveButton href={href} title={title} kind="Rates" />
      </PageHero>
      <div className="container page">
        <div className="layout-2">
          <div>
            {rows.length ? (
              <>
                <RateTable rows={rows} showItem={false} showCity={isAll} />
                {rows.some((r) => r.sample) && <SampleRatesNotice />}
              </>
            ) : (
              <EmptyState
                title={`No ${item.name.toLowerCase()} rate is published for ${scope.name}`}
                actions={
                  <>
                    <Link className="btn btn-primary" href="/quotes/new">Request a supplier quote</Link>
                    <Link className="btn btn-outline" href={`/rates/${scope.slug}`}>All rates in {scope.name}</Link>
                  </>
                }
              >
                A figure is shown only when its specification, effective date and source are on record. Nothing has been recorded for this item here yet.
              </EmptyState>
            )}

            {!!elsewhere.length && (
              <>
                <h2>{item.name} in other cities</h2>
                <RateTable rows={elsewhere} showItem={false} />
                {elsewhere.some((r) => r.sample) && <SampleRatesNotice />}
              </>
            )}

            <h2>Reading this rate</h2>
            <div className="prose">
              <ul>
                <li>Compare like with like: the same brand, grade, size and unit ({item.unit}).</li>
                <li>Ask whether the figure includes delivery, loading and taxes.</li>
                <li>Rates move with fuel, currency and seasonal demand — treat any figure older than its review cadence as out of date.</li>
              </ul>
            </div>
            <Notice warn>
              <strong>Not a quotation.</strong> Published rates are indicative. Confirm the final price in writing with your supplier before you order.
            </Notice>
          </div>
          <aside>
            {!!tools.length && (
              <div className="side-card">
                <h3>Calculators that use this rate</h3>
                <ul>
                  {tools.map((c) => (
                    <li key={c.slug}><Link href={`/calculators/${c.category}/${c.slug}`}>{c.name}</Link></li>
                  ))}
                </ul>
              </div>
            )}
            <div className="side-card">
              <h3>{item.name} by city</h3>
              <ul>
                {!isAll && <li><Link href={`/rates/pakistan/${item.slug}`}>All Pakistan</Link></li>}
                {majorCities.filter((c) => c.slug !== scope.slug).map((c) => (
                  <li key={c.slug}><Link href={`/rates/${c.slug}/${item.slug}`}>{c.name}</Link></li>
                ))}
              </ul>
            </div>
            <div className="side-card">
              <h3>More {group.name.toLowerCase()}</h3>
              <ul>
                {rateItems.filter((r) => r.group === item.group && r.slug !== item.slug).map((r) => (
                  <li key={r.slug}><Link href={`/rates/${scope.slug}/${r.slug}`}>{r.name}</Link></li>
                ))}
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
