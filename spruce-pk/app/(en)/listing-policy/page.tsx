import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'Listing policy',
  description: 'Rules for listings on Spruce.pk.',
  alternates: { canonical: '/listing-policy' },
};

export default function ListingPolicyPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Listing policy' }]} title={'Listing policy'} intro={'What may be listed on Spruce.pk and how listings must be described.'} />
      <div className="container page">
            <div style={{ marginBottom: 22 }}>
              <Notice warn>
                <strong>Draft for review.</strong> This text is a working draft prepared with the website. It must be reviewed and approved by the owner and a qualified legal adviser before launch, and is not yet a binding policy.
              </Notice>
            </div>
        <div className="prose">

          <h2>Listings must be</h2>
          <ul>
            <li><strong>Real:</strong> an actual property, product, service, job or business that you are entitled to advertise.</li>
            <li><strong>Accurate:</strong> correct location, size with unit, specification, condition and price. Photos must show the actual item.</li>
            <li><strong>Lawful:</strong> permitted to be sold or offered in Pakistan, with any required licences or approvals.</li>
            <li><strong>Current:</strong> removed or updated when sold, rented, filled or no longer available.</li>
          </ul>
          <h2>Not allowed</h2>
          <ul>
            <li>Duplicate, misleading or bait listings, and prices that are not genuinely offered.</li>
            <li>Counterfeit, stolen, hazardous or prohibited goods.</li>
            <li>Property advertised without the right to sell or let it.</li>
            <li>Fake reviews, or reviews written by the business itself or in exchange for payment.</li>
            <li>Content that is abusive, discriminatory or infringes someone else’s rights.</li>
          </ul>
          <h2>Review and removal</h2>
          <p>Listings are reviewed before they are published and may be edited, declined or removed if they break these rules. Repeated breaches may lead to an account being restricted.</p>
          <h2>Report a listing</h2>
          <p>Use the <Link href="/contact">contact page</Link> and choose “Report a listing”.</p>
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
