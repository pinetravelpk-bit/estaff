import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'Help & support',
  description: 'Answers about using Spruce.pk: calculators, rates, listings, saved pages and accounts.',
  alternates: { canonical: '/help' },
};

export default function HelpPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Help & support' }]} title={'Help & support'} intro={'Answers to common questions about using Spruce.pk.'} />
      <div className="container page">
        <div className="prose">

          <h2>Calculators</h2>
          <div className="faq">
            <details><summary>Are the calculator results accurate?</summary><p>They are planning estimates based on disclosed formulas and the numbers you enter. Site conditions, design and workmanship change real quantities, so have an engineer or contractor confirm before you buy.</p></details>
            <details><summary>Why is no price filled in for me?</summary><p>Prices change by city, brand and day. Rather than guess, the calculators ask for the rate you have actually been quoted.</p></details>
            <details><summary>Which marla size is used?</summary><p>You choose. Marla size differs between authorities and housing societies (272.25, 250 or 225 sq ft are all in use), so each area tool lets you pick the convention on your documents.</p></details>
            <details><summary>Can I keep a copy of a result?</summary><p>Yes. Use “Print / save PDF” or “Copy result” on any calculator.</p></details>
          </div>
          <h2>Market rates</h2>
          <div className="faq">
            <details><summary>Where do rates come from?</summary><p>A rate is published only with its specification, city, effective date and source. Figures marked “Sample” are design-preview examples, not verified rates.</p></details>
            <details><summary>Why does a rate say “Not published”?</summary><p>Nothing has been recorded for that item and city yet. Ask local suppliers for a written quotation.</p></details>
          </div>
          <h2>Listings and accounts</h2>
          <div className="faq">
            <details><summary>Why are category pages empty?</summary><p>Only approved, real records are shown, and none has been published yet. The site does not fill pages with made-up listings.</p></details>
            <details><summary>Can I log in or post a listing online?</summary><p>Not yet. Accounts and online submission are still being built. The forms say so clearly and never pretend that something was sent.</p></details>
            <details><summary>Where are my saved pages?</summary><p>On <Link href="/saved">Saved</Link>. They are stored in this browser only and are not synced to other devices.</p></details>
          </div>
          <h2>More help</h2>
          <ul>
            <li><Link href="/safety">Safety &amp; trust</Link></li>
            <li><Link href="/listing-policy">Listing policy</Link></li>
            <li><Link href="/privacy">Privacy</Link></li>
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
