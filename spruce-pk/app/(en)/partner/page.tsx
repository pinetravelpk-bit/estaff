import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';
import { RequestForm } from '@/components/request-form';
import { cities } from '@/lib/cities';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Partner with us',
  description: 'Partnership enquiries for suppliers, builders, service providers and data partners.',
  alternates: { canonical: '/partner' },
};

export default function PartnerPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Partner with us' }]} title={'Partner with us'} intro={'Suppliers, builders, service providers and data partners can work with Spruce.pk.'} />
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
            <RequestForm kind='partner' cities={cities} contactEmail={site.contactEmail} />
          </div>
          <aside>
            <div className="side-card">
          <h3>Ways to take part</h3>
          <ul>
            <li><Link href="/post-listing?type=company">List your business</Link></li>
            <li><Link href="/b2b">B2B and wholesale</Link></li>
            <li><Link href="/rates">Market rates</Link></li>
          </ul>
        </div>
          </aside>
        </div>
      </div>
    </>
  );
}
