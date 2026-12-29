import type { Metadata } from 'next';
import { BottomNav, Footer, Header } from '@/components/chrome';

export const metadata: Metadata = {
  title: 'Spruce.pk — سب کچھ تلاش کریں۔ کچھ بھی تعمیر کریں۔',
  description: 'تعمیرات، جائیداد، مصنوعات اور کاروبار کے لیے پاکستان کی ڈیجیٹل سپر مارکیٹ پلیس۔',
  alternates: { canonical: '/ur', languages: { en: '/', ur: '/ur' } },
};

/** Urdu (RTL) shell. The root <html> stays lang="en"; this subtree declares its own language and direction. */
export default function UrduLayout({ children }: { children: React.ReactNode }) {
  return (
    <div lang="ur" dir="rtl">
      <Header locale="ur" />
      <main id="main">{children}</main>
      <Footer locale="ur" />
      <BottomNav locale="ur" />
    </div>
  );
}
