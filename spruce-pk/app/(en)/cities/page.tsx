import type { Metadata } from 'next';
import Link from 'next/link';
import { MapPin } from 'lucide-react';
import { PageHero } from '@/components/page-parts';
import { cities, majorCities } from '@/lib/cities';

export const metadata: Metadata = {
  title: 'Explore Pakistan by city',
  description: 'Browse market rates, property, businesses and services by city across Pakistan.',
  alternates: { canonical: '/cities' },
};

const CITY_IMAGES: Record<string, string> = {
  islamabad: '/images/city/islamabad.webp',
  lahore: '/images/city/lahore.webp',
  karachi: '/images/city/karachi.webp',
  peshawar: '/images/city/peshawar.webp',
  faisalabad: '/images/city/faisalabad.webp',
};

export default function CitiesPage() {
  const featured = majorCities.filter((c) => CITY_IMAGES[c.slug]);
  return (
    <>
      <PageHero crumbs={[{ label: 'Cities' }]} title="Explore Pakistan by city" intro={`Rates, property, businesses and services in ${cities.length} cities and destinations.`} />
      <div className="container page">
        <div className="grid grid-5">
          {featured.map((c) => (
            <article className="card stack city" key={c.slug}>
              <div className="media"><img src={CITY_IMAGES[c.slug]} alt="" loading="lazy" /></div>
              <div className="strip">
                <MapPin size={22} className="ico" aria-hidden="true" />
                <h3><Link className="card-link" href={`/cities/${c.slug}`}>{c.name}</Link></h3>
              </div>
            </article>
          ))}
        </div>
        <h2>All cities</h2>
        <div className="tiles">
          {cities.map((c) => (
            <Link className="tile" key={c.slug} href={`/cities/${c.slug}`}>
              <span>{c.name}</span>
              <MapPin size={18} aria-hidden="true" />
            </Link>
          ))}
        </div>
      </div>
    </>
  );
}
