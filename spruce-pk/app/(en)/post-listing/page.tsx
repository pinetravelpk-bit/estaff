import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';
import { RequestForm } from '@/components/request-form';
import { cities } from '@/lib/cities';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Post a free listing',
  description: 'Post a property, business, product, service, job or classified ad on Spruce.pk.',
  alternates: { canonical: '/post-listing' },
};

export default function PostListingPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Post a listing' }]} title={'Post a free listing'} intro={'Advertise a property, business, product, service, job or classified ad.'} />
      <div className="container page">
        <div className="layout-2">
          <div>
            {!site.contactEmail && (
              <div style={{ marginBottom: 18 }}>
                <Notice warn>
                  <strong>Online submissions are not connected in this build.</strong> You can fill in the form to prepare your request as text, but it will not be sent to anyone from here.
                </Notice>
              </div>
            )}
            <RequestForm kind='listing' cities={cities} contactEmail={site.contactEmail} />
          </div>
          <aside>
            <div className="side-card">
          <h3>Listing rules</h3>
          <p style={{ fontSize: 14.5, marginBottom: 10 }}>Listings must be real, legal and accurately described. Read the policy before you post.</p>
          <ul>
            <li><Link href="/listing-policy">Listing policy</Link></li>
            <li><Link href="/safety">Safety &amp; trust</Link></li>
          </ul>
        </div>
          </aside>
        </div>
      </div>
    </>
  );
}
