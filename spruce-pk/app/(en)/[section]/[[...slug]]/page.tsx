import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, MapPin, Scale } from 'lucide-react';
import { EmptyState, Notice, PageHero, type Crumb } from '@/components/page-parts';
import { SaveButton } from '@/components/save-button';
import { sampleProducts, sampleProperties } from '@/lib/fixtures';
import { allSectionPaths, getNav, sectionTree, templatedSections, type SectionSlug, type TaxNode } from '@/lib/nav';
import { accountNodes, actionNodes, sectionInfo } from '@/lib/sections';
import { site } from '@/lib/site';

export const dynamicParams = false;
export const generateStaticParams = () => allSectionPaths();

type Props = { params: Promise<{ section: string; slug?: string[] }> };

function resolve(section: string, slug: string[] = []) {
  if (!(templatedSections as readonly string[]).includes(section) || slug.length > 2) return null;
  const main = getNav(section)!;
  const tree = sectionTree(section as SectionSlug);
  const group = slug[0] ? tree.find((n) => n.slug === slug[0]) : undefined;
  if (slug[0] && !group) return null;
  const leaf = slug[1] ? group!.children.find((n) => n.slug === slug[1]) : undefined;
  if (slug[1] && !leaf) return null;
  return { section: section as SectionSlug, main, tree, group, leaf };
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { section, slug } = await params;
  const r = resolve(section, slug);
  if (!r) return {};
  const path = ['', section, ...(slug ?? [])].join('/');
  const title = r.leaf ? `${r.leaf.label} — ${r.group!.label}` : r.group ? `${r.group.label} — ${r.main.label}` : r.main.label;
  const description = r.leaf || r.group ? `${(r.leaf ?? r.group)!.label} in ${r.main.label} on Spruce.pk. ${r.main.blurb}` : r.main.blurb;
  return { title, description, alternates: { canonical: path } };
}

function Tiles({ base, nodes }: { base: string; nodes: TaxNode[] }) {
  return (
    <div className="tiles">
      {nodes.map((n) => (
        <Link className="tile" key={n.slug} href={`${base}/${n.slug}`}>
          <span>{n.label}</span>
          <ArrowRight size={18} className="flip-rtl" aria-hidden="true" />
        </Link>
      ))}
    </div>
  );
}

/** Design-preview fixtures for this page, if any. Only rendered while demo content is on. */
function Samples({ section, group, leaf }: { section: SectionSlug; group?: string; leaf?: string }) {
  if (!site.demoContent) return null;
  if (section === 'property') {
    const items = sampleProperties.filter((p) => {
      const g = p.purpose === 'rent' ? 'for-rent' : 'for-sale';
      return (!group || group === g) && (!leaf || leaf === p.type);
    });
    if (!items.length || (group && !['for-sale', 'for-rent'].includes(group))) return null;
    return (
      <>
        <div className="card-list">
          {items.map((p) => (
            <article className="card stack prop" key={p.id}>
              <div className="media">
                <img src={p.image} alt="" loading="lazy" />
                <span className={`badge${p.purpose === 'rent' ? ' rent' : ''}`}>{p.purpose === 'rent' ? 'For Rent' : 'For Sale'}</span>
                <span className="badge sample">Sample listing</span>
              </div>
              <div className="strip">
                <div className="txt">
                  <h3>{p.title}</h3>
                  <p className="loc"><MapPin size={15} aria-hidden="true" /> {p.location}</p>
                </div>
              </div>
            </article>
          ))}
        </div>
        <SampleNote what="listings" />
      </>
    );
  }
  if (section === 'shopping') {
    const items = sampleProducts.filter((p) => !leaf || leaf === p.category);
    if (!items.length || (group && !leaf)) return null;
    return (
      <>
        <div className="card-list">
          {items.map((p) => (
            <article className="card shop-card" key={p.id}>
              <div className="media"><img src={p.image} alt="" loading="lazy" /></div>
              <div className="body">
                <h3>{p.title}{p.titleLine2 ? ` ${p.titleLine2}` : ''}</h3>
                <p className="sub">{p.spec}</p>
                <span className="tag sample" style={{ marginTop: 8 }}>Sample product</span>
              </div>
            </article>
          ))}
        </div>
        <SampleNote what="products" />
      </>
    );
  }
  return null;
}

function SampleNote({ what }: { what: string }) {
  return (
    <p className="calc-meta">
      These are illustrative sample {what} from the design preview — not real offers. They have no price, seller or detail page.
    </p>
  );
}

export default async function SectionPage({ params }: Props) {
  const { section, slug } = await params;
  const r = resolve(section, slug);
  if (!r) notFound();
  const info = sectionInfo[r.section];
  const base = `/${r.section}`;
  const crumbs: Crumb[] = [{ label: r.main.label, href: base }];
  if (r.group) crumbs.push({ label: r.group.label, href: `${base}/${r.group.slug}` });
  if (r.leaf) crumbs.push({ label: r.leaf.label });

  // Section landing: every group with its children.
  if (!r.group) {
    return (
      <>
        <PageHero crumbs={crumbs} title={r.main.label} intro={r.main.blurb}>
          <Link className="btn btn-light" href={info.post.href}>{info.post.label}</Link>
          <Link className="btn btn-dark" href={`/search?type=${r.section}`}>Search {r.main.label.toLowerCase()}</Link>
        </PageHero>
        <div className="container page">
          <Samples section={r.section} />
          {r.tree.map((g) => (
            <section className="group-block" key={g.slug} style={{ marginTop: 26 }}>
              <div className="section-head">
                <h2><Link href={`${base}/${g.slug}`}>{g.label}</Link></h2>
                <Link className="more-link" href={`${base}/${g.slug}`}>View all <ArrowRight size={18} className="flip-rtl" aria-hidden="true" /></Link>
              </div>
              <Tiles base={`${base}/${g.slug}`} nodes={g.children} />
            </section>
          ))}
        </div>
      </>
    );
  }

  // Group hub: its categories.
  if (!r.leaf) {
    return (
      <>
        <PageHero crumbs={crumbs} title={r.group.label} intro={r.group.note ?? `Browse ${r.group.label.toLowerCase()} in ${r.main.label}.`}>
          <Link className="btn btn-light" href={info.post.href}>{info.post.label}</Link>
        </PageHero>
        <div className="container page">
          <Samples section={r.section} group={r.group.slug} />
          <h2>Categories</h2>
          <Tiles base={`${base}/${r.group.slug}`} nodes={r.group.children} />
          <h2>More in {r.main.label}</h2>
          <div className="chips">
            {r.tree.filter((g) => g.slug !== r.group!.slug).slice(0, 24).map((g) => (
              <Link className="chip" key={g.slug} href={`${base}/${g.slug}`}>{g.label}</Link>
            ))}
            <Link className="chip" href={base}>All {r.main.label.toLowerCase()}</Link>
          </div>
        </div>
      </>
    );
  }

  // Listing page.
  const href = `${base}/${r.group.slug}/${r.leaf.slug}`;
  const action = actionNodes[r.leaf.slug];
  const needsAccount = accountNodes.has(r.leaf.slug);
  const title = r.leaf.label;
  return (
    <>
      <PageHero crumbs={crumbs} title={title} intro={action?.text ?? `${title} in ${r.group.label} — ${r.main.label} on Spruce.pk.`}>
        <SaveButton href={href} title={`${title} — ${r.main.label}`} kind={r.main.label} />
      </PageHero>
      <div className="container page">
        <div className="layout-2">
          <div>
            <Samples section={r.section} group={r.group.slug} leaf={r.leaf.slug} />
            {action ? (
              <EmptyState title={title} actions={<Link className="btn btn-primary" href={action.href}>{action.label} <ArrowRight size={18} className="flip-rtl" aria-hidden="true" /></Link>}>
                {action.text}
              </EmptyState>
            ) : needsAccount ? (
              <EmptyState
                title={`${title} needs an account`}
                actions={
                  <>
                    <Link className="btn btn-primary" href="/calculators">Use the calculators</Link>
                    <Link className="btn btn-outline" href="/saved">Saved on this device</Link>
                  </>
                }
              >
                This tool keeps private project data, so it will only work once accounts are switched on. Accounts are not available in this build, and nothing is stored on a server.
              </EmptyState>
            ) : (
              <EmptyState
                title={`No ${info.noun} are published in ${title} yet`}
                actions={
                  <>
                    <Link className="btn btn-primary" href={info.post.href}>{info.post.label}</Link>
                    <Link className="btn btn-outline" href="/quotes/new">Request a quote</Link>
                  </>
                }
              >
                Only approved records appear here, and none has been published in this category so far. A published record will show {info.shows}.
              </EmptyState>
            )}
            {r.section === 'compare' && (
              <p style={{ marginTop: 18 }}>
                <Link className="pill" href="/shopping"><Scale size={18} aria-hidden="true" /> Browse product categories</Link>
              </p>
            )}
            <div style={{ marginTop: 24 }}>
              <Notice>
                <strong>Stay safe.</strong> Meet in a public place, verify documents and ownership, and never pay in advance to someone you have not verified. Read the <Link href="/safety" style={{ textDecoration: 'underline', fontWeight: 600 }}>safety guidance</Link>.
              </Notice>
            </div>
          </div>
          <aside>
            <div className="side-card">
              <h3>{r.group.label}</h3>
              <ul>
                {r.group.children.filter((n) => n.slug !== r.leaf!.slug).map((n) => (
                  <li key={n.slug}><Link href={`${base}/${r.group!.slug}/${n.slug}`}>{n.label}</Link></li>
                ))}
              </ul>
            </div>
            <div className="side-card">
              <h3>Related tools</h3>
              <ul>
                <li><Link href="/calculators">Calculators</Link></li>
                <li><Link href="/rates">Market rates</Link></li>
                <li><Link href="/cities">Browse by city</Link></li>
              </ul>
            </div>
          </aside>
        </div>
      </div>
    </>
  );
}
