import type { Metadata } from 'next';
import { Notice, PageHero } from '@/components/page-parts';
import { SavedList } from '@/components/saved-list';

export const metadata: Metadata = {
  title: 'Saved',
  description: 'Pages you have saved on this device.',
  alternates: { canonical: '/saved' },
  robots: { index: false, follow: true },
};

export default function SavedPage() {
  return (
    <>
      <PageHero crumbs={[{ label: 'Saved' }]} title="Saved" intro="Calculators, rates and categories you saved on this device." />
      <div className="container page">
        <SavedList />
        <div style={{ marginTop: 24 }}>
          <Notice>
            <strong>Saved in this browser only.</strong> There are no accounts yet, so saved pages are not synced to other devices and are lost if you clear your browser data.
          </Notice>
        </div>
      </div>
    </>
  );
}
