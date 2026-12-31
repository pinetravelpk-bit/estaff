import Link from 'next/link';
import { ChevronRight, Info, SearchX, TriangleAlert } from 'lucide-react';
import { site } from '@/lib/site';

export type Crumb = { label: string; href?: string };

/** Breadcrumb trail plus matching BreadcrumbList structured data. */
export function Crumbs({ items }: { items: Crumb[] }) {
  const all: Crumb[] = [{ label: 'Home', href: '/' }, ...items];
  const ld = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: all.map((c, i) => ({
      '@type': 'ListItem',
      position: i + 1,
      name: c.label,
      ...(c.href ? { item: `${site.url}${c.href}` } : {}),
    })),
  };
  return (
    <>
      <nav className="crumbs" aria-label="Breadcrumb">
        {all.map((c, i) => (
          <span key={`${c.label}-${i}`} style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
            {i > 0 && <ChevronRight size={14} className="flip-rtl" aria-hidden="true" />}
            {c.href && i < all.length - 1 ? <Link href={c.href}>{c.label}</Link> : <span aria-current="page">{c.label}</span>}
          </span>
        ))}
      </nav>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
    </>
  );
}

export function PageHero({ crumbs, title, intro, children }: { crumbs: Crumb[]; title: string; intro?: string; children?: React.ReactNode }) {
  return (
    <header className="page-hero">
      <div className="container">
        <Crumbs items={crumbs} />
        <h1>{title}</h1>
        {intro && <p>{intro}</p>}
        {children && <div className="actions">{children}</div>}
      </div>
    </header>
  );
}

export function Notice({ warn, children }: { warn?: boolean; children: React.ReactNode }) {
  return (
    <div className={`notice${warn ? ' warn' : ''}`} role="note">
      {warn ? <TriangleAlert size={20} aria-hidden="true" /> : <Info size={20} aria-hidden="true" />}
      <div>{children}</div>
    </div>
  );
}

/** Honest empty state: says plainly that nothing is published, and offers real next steps. */
export function EmptyState({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <div className="empty">
      <SearchX size={38} strokeWidth={1.6} aria-hidden="true" />
      <h3>{title}</h3>
      <p>{children}</p>
      {actions && <div className="actions">{actions}</div>}
    </div>
  );
}

export function JsonLd({ data }: { data: unknown }) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, '\\u003c') }} />;
}
