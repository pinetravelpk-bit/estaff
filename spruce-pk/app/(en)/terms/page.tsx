import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'Terms of use',
  description: 'Terms that apply to using Spruce.pk.',
  alternates: { canonical: '/terms' },
};

export default function TermsPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Terms of use' }]} title={'Terms of use'} intro={'The terms that apply when you use Spruce.pk.'} />
      <div className="container page">
            <div style={{ marginBottom: 22 }}>
              <Notice warn>
                <strong>Draft for review.</strong> This text is a working draft prepared with the website. It must be reviewed and approved by the owner and a qualified legal adviser before launch, and is not yet a binding policy.
              </Notice>
            </div>
        <div className="prose">

          <h2>1. Using the site</h2>
          <p>Spruce.pk provides calculators, market-rate information and category pages for general information. By using the site you agree to use it lawfully and not to interfere with its operation.</p>
          <h2>2. Estimates and rates</h2>
          <p>Calculator results are planning estimates produced from the values you enter. Published rates are indicative and may be out of date. Neither is a quotation, valuation, or engineering, legal or financial advice. Confirm quantities, prices and suitability with qualified professionals and your suppliers before relying on them.</p>
          <h2>3. Listings and third parties</h2>
          <p>Listings, when available, are provided by third parties who are responsible for their accuracy. Any dealing between you and a seller, provider or advertiser is between the two of you.</p>
          <h2>4. Your content</h2>
          <p>Content you submit must be accurate and lawful and must comply with the <Link href="/listing-policy">listing policy</Link>.</p>
          <h2>5. Liability</h2>
          <p>The site is provided as is. To the extent the law allows, Spruce.pk is not liable for losses arising from reliance on estimates, rates or third-party content.</p>
          <h2>6. Changes</h2>
          <p>These terms may be updated. The current version will always be published on this page.</p>
          <h2>Related</h2>
          <ul>
            <li><Link href="/privacy">Privacy</Link></li>
            <li><Link href="/listing-policy">Listing policy</Link></li>
            <li><Link href="/refund-policy">Refund policy</Link></li>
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
