import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'About Spruce.pk',
  description: 'Spruce.pk is a digital marketplace for construction, property, products and businesses in Pakistan.',
  alternates: { canonical: '/about' },
};

export default function AboutPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'About Spruce.pk' }]} title={'About Spruce.pk'} intro={'Find everything. Build anything.'} />
      <div className="container page">
        <div className="prose">

          <h2>What Spruce.pk is</h2>
          <p>Spruce.pk is being built as one place to plan a build, find property, discover businesses and compare products in Pakistan. It brings together a construction and property marketplace, a business directory, shopping and comparison, market rates and practical calculators.</p>
          <h2>How we work</h2>
          <ul>
            <li><strong>No invented data.</strong> Rates, listings and reviews are shown only when they are real and on record. Where nothing is published, the page says so.</li>
            <li><strong>Sources and dates.</strong> A market rate carries its specification, effective date and source.</li>
            <li><strong>Your numbers stay yours.</strong> Calculators run in your browser using the figures you enter.</li>
            <li><strong>English and Urdu.</strong> The homepage is available in <Link href="/ur">Urdu</Link>, with more pages to follow.</li>
          </ul>
          <h2>Where things stand</h2>
          <p>The calculators, market-rate structure, category pages and city pages are available now. Accounts, online listing submission, reviews and seller tools are still being built.</p>
          <h2>Explore</h2>
          <ul>
            <li><Link href="/calculators">Calculators</Link></li>
            <li><Link href="/rates">Market rates</Link></li>
            <li><Link href="/cities">Cities</Link></li>
            <li><Link href="/partner">Partner with us</Link></li>
          </ul>
        </div>
        <div style={{ marginTop: 26, maxWidth: '76ch' }}>
          <Notice>
            Something missing or unclear? <Link href="/contact" style={{ textDecoration: 'underline', fontWeight: 600 }}>Contact us</Link>.
          </Notice>
        </div>
      </div>
    </>
  );
}
