import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { Notice, PageHero } from '@/components/page-parts';
import { RateTable, SampleRatesNotice } from '@/components/rate-table';
import { SaveButton } from '@/components/save-button';
import { cities, getCity, majorCities } from '@/lib/cities';
import { getRates } from '@/lib/rates';

export const dynamicParams = false;
export const generateStaticParams = () => cities.map((c) => ({ city: c.slug }));

type Props = { params: Promise<{ city: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { city } = await params;
  const c = getCity(city);
  if (!c) return {};
  return {
    title: `${c.name} — rates, property and businesses`,
    description: `Market rates, property, companies, shopping and services in ${c.name}.`,
    alternates: { canonical: `/cities/${c.slug}` },
  };
}

const LINKS = [
  { label: 'Property', desc: 'Homes, plots and commercial units', href: '/property' },
  { label: 'Construction', desc: 'Builders, plans and interiors', href: '/construction' },
  { label: 'Companies', desc: 'Businesses by industry', href: '/companies' },
  { label: 'Services', desc: 'Home, building and business services', href: '/services' },
  { label: 'Shopping', desc: 'Products for home and project', href: '/shopping' },
  { label: 'Classifieds', desc: 'Buy and sell locally', href: '/classifieds' },
];

export default async function CityPage({ params }: Props) {
  const { city } = await params;
  const c = getCity(city);
  if (!c) notFound();
  const rates = getRates({ city: c.slug });
  return (
    <>
      <PageHero crumbs={[{ label: 'Cities', href: '/cities' }, { label: c.name }]} title={c.name} intro={`Market rates, property, businesses and services in ${c.name}.`}>
        <SaveButton href={`/cities/${c.slug}`} title={c.name} kind="City" />
        <Link className="btn btn-dark" href={`/rates/${c.slug}`}>Market rates in {c.name}</Link>
      </PageHero>
      <div className="container page">
        <h2>Market rates</h2>
        {rates.length ? (
          <>
            <RateTable rows={rates} showCity={false} />
            <SampleRatesNotice />
          </>
        ) : (
          <Notice warn>
            <strong>No rates are published for {c.name} yet.</strong> See <Link href={`/rates/${c.slug}`} style={{ textDecoration: 'underline', fontWeight: 600 }}>which items will be tracked</Link>.
          </Notice>
        )}

        <h2>Browse</h2>
        <div className="tiles">
          {LINKS.map((l) => (
            <Link className="tile" key={l.href} href={l.href}>
              <span>{l.label}<small>{l.desc}</small></span>
              <ArrowRight size={18} className="flip-rtl" aria-hidden="true" />
            </Link>
          ))}
        </div>
        <p className="calc-meta">Category pages cover all of Pakistan. City filtering of listings will apply once listings are published.</p>

        <h2>Other cities</h2>
        <div className="chips">
          {majorCities.filter((m) => m.slug !== c.slug).map((m) => (
            <Link className="chip" key={m.slug} href={`/cities/${m.slug}`}>{m.name}</Link>
          ))}
          <Link className="chip" href="/cities">All cities</Link>
        </div>
      </div>
    </>
  );
}
