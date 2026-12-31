import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';
import { RequestForm } from '@/components/request-form';
import { cities } from '@/lib/cities';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Request a quote',
  description: 'Prepare a clear quote request for construction, renovation, solar and home-improvement work in Pakistan.',
  alternates: { canonical: '/quotes/new' },
};

export default function QuotePage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Request a quote' }]} title={'Request a quote'} intro={'Describe your construction or home-improvement project once, clearly, so providers can quote the same scope.'} />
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
            <RequestForm kind='quote' cities={cities} contactEmail={site.contactEmail} />
          </div>
          <aside>
            <div className="side-card">
          <h3>Before you ask for quotes</h3>
          <ul>
            <li><Link href="/calculators/construction/construction-cost">Estimate your covered area</Link></li>
            <li><Link href="/calculators/construction/grey-structure">Estimate grey-structure materials</Link></li>
            <li><Link href="/rates">Check market rates</Link></li>
          </ul>
        </div>
        <div className="side-card">
          <h3>Comparing quotations</h3>
          <p style={{ fontSize: 14.5 }}>Ask every provider to quote the same scope, material brands and payment schedule, in writing, so the figures can be compared fairly.</p>
        </div>
          </aside>
        </div>
      </div>
    </>
  );
}
