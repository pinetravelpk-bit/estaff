import type { Metadata } from 'next';
import Link from 'next/link';
import { Notice, PageHero } from '@/components/page-parts';

export const metadata: Metadata = {
  title: 'Privacy',
  description: 'How Spruce.pk handles information.',
  alternates: { canonical: '/privacy' },
};

export default function PrivacyPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Privacy' }]} title={'Privacy'} intro={'What information this website handles, and what it does not.'} />
      <div className="container page">
            <div style={{ marginBottom: 22 }}>
              <Notice warn>
                <strong>Draft for review.</strong> This text is a working draft prepared with the website. It must be reviewed and approved by the owner and a qualified legal adviser before launch, and is not yet a binding policy.
              </Notice>
            </div>
        <div className="prose">

          <h2>What this build stores</h2>
          <ul>
            <li><strong>On your device only:</strong> your chosen city and the pages you save are kept in your browser’s local storage. They are not sent to a server and you can clear them at any time from your browser or the <Link href="/saved">Saved</Link> page.</li>
            <li><strong>Calculators:</strong> the values you enter are processed in your browser and are not transmitted or stored.</li>
            <li><strong>Forms:</strong> enquiry forms do not submit to a server in this build. If you choose to send a prepared request, it goes from your own email app.</li>
            <li><strong>Accounts:</strong> there is no account system yet, so no passwords or profiles are collected.</li>
          </ul>
          <h2>Cookies and analytics</h2>
          <p>This build does not set advertising or analytics cookies. If analytics or advertising are added later, this page will be updated first and consent will be requested where required.</p>
          <h2>When features are added</h2>
          <p>Accounts, listings and enquiries will require collecting contact details. Before those features launch, this policy will describe what is collected, why, how long it is kept and how to request access or deletion.</p>
          <h2>Related</h2>
          <ul>
            <li><Link href="/terms">Terms of use</Link></li>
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
