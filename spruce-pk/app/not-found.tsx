import Link from 'next/link';
import { BottomNav, Footer, Header } from '@/components/chrome';

export default function NotFound() {
  return (
    <>
      <Header />
      <main id="main" className="container notfound">
        <h1>Page not found</h1>
        <p>The page you are looking for does not exist or is no longer published. Try a search, or start again from the homepage.</p>
        <div className="actions">
          <Link className="btn btn-primary" href="/">Go to homepage</Link>
          <Link className="btn btn-outline" href="/search">Search Spruce.pk</Link>
        </div>
      </main>
      <Footer />
      <BottomNav />
    </>
  );
}
