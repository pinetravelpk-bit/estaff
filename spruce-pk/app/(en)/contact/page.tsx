import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';
import { RequestForm } from '@/components/request-form';
import { cities } from '@/lib/cities';
import { site } from '@/lib/site';

export const metadata: Metadata = {
  title: 'Contact us',
  description: 'Contact the Spruce.pk team.',
  alternates: { canonical: '/contact' },
};

export default function ContactPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Contact' }]} title={'Contact us'} intro={'Questions, problems to report, or suggestions for the marketplace.'} />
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
            <RequestForm kind='contact' cities={cities} contactEmail={site.contactEmail} />
          </div>
          <aside>
            <div className="side-card">
          <h3>Quick answers</h3>
          <ul>
            <li><Link href="/help">Help &amp; support</Link></li>
            <li><Link href="/safety">Safety &amp; trust</Link></li>
            <li><Link href="/listing-policy">Listing policy</Link></li>
          </ul>
        </div>
        {site.contactEmail && (
          <div className="side-card">
            <h3>Email</h3>
            <p style={{ fontSize: 14.5 }}><a href={`mailto:${site.contactEmail}`} style={{ color: 'var(--green)', fontWeight: 700 }}>{site.contactEmail}</a></p>
          </div>
        )}
          </aside>
        </div>
      </div>
    </>
  );
}
