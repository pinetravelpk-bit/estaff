import { BottomNav, Footer, Header } from '@/components/chrome';

export default function EnglishLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <Header locale="en" />
      <main id="main">{children}</main>
      <Footer locale="en" />
      <BottomNav locale="en" />
    </>
  );
}
