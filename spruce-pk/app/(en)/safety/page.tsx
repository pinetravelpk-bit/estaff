import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'Safety & trust',
  description: 'Practical safety guidance for property, construction, shopping and classifieds in Pakistan.',
  alternates: { canonical: '/safety' },
};

export default function SafetyPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Safety & trust' }]} title={'Safety & trust'} intro={'Practical steps to protect yourself when buying, hiring or selling.'} />
      <div className="container page">
        <div className="prose">

          <h2>Property</h2>
          <ul>
            <li>Verify ownership and title documents with the relevant authority or housing society before paying anything.</li>
            <li>Confirm the plot size in square feet — marla size differs between societies.</li>
            <li>Visit the property in person, and take independent legal advice before signing or transferring money.</li>
          </ul>
          <h2>Construction and services</h2>
          <ul>
            <li>Get written quotations for the same scope from more than one provider.</li>
            <li>Agree a written contract covering scope, materials, timeline and a stage-wise payment schedule.</li>
            <li>Do not pay the full amount in advance. Keep receipts for every payment.</li>
            <li>Structural, electrical and gas work should be designed and checked by qualified professionals.</li>
          </ul>
          <h2>Shopping and classifieds</h2>
          <ul>
            <li>Meet in a public place and inspect the item before paying.</li>
            <li>Be cautious of prices far below the market and of pressure to pay quickly.</li>
            <li>Never share one-time passwords, card PINs or banking passwords with anyone.</li>
          </ul>
          <h2>About information on this site</h2>
          <p>Calculator results are planning estimates and published rates are indicative. They are not quotations, valuations or professional advice.</p>
          <h2>Report a problem</h2>
          <p>If something on the site looks wrong, misleading or unsafe, <Link href="/contact">tell us</Link>.</p>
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
