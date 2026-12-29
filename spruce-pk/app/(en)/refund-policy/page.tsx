import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'Refund policy',
  description: 'Refunds for paid services on Spruce.pk.',
  alternates: { canonical: '/refund-policy' },
};

export default function RefundPolicyPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Refund policy' }]} title={'Refund policy'} intro={'How refunds will work for any paid services.'} />
      <div className="container page">
            <div style={{ marginBottom: 22 }}>
              <Notice warn>
                <strong>Draft for review.</strong> This text is a working draft prepared with the website. It must be reviewed and approved by the owner and a qualified legal adviser before launch, and is not yet a binding policy.
              </Notice>
            </div>
        <div className="prose">

          <h2>Current position</h2>
          <p>Spruce.pk does not take payments in this build. Calculators, rates and browsing are free, and there are no paid listings, subscriptions or checkout.</p>
          <h2>Purchases from sellers</h2>
          <p>If you buy from a seller or hire a provider you found through the site, the sale and any refund, return or warranty are governed by that seller’s own terms. Ask for those terms in writing before you pay.</p>
          <h2>If paid services are introduced</h2>
          <p>Before any paid listing or advertising product is offered, this page will set out the price, what is included, the refund conditions and how to request a refund.</p>
          <h2>Related</h2>
          <ul>
            <li><Link href="/terms">Terms of use</Link></li>
            <li><Link href="/safety">Safety &amp; trust</Link></li>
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
